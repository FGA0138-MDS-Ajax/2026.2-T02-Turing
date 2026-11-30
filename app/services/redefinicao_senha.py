"""Regras do "Esqueci minha senha".

Fluxo:
1. O usuario informa o e-mail (SolicitarRedefinicao). Se a conta existir,
   ativa, recebe um link com um token aleatorio de uso unico, valido por
   REDEFINICAO_SENHA_MINUTOS. O banco guarda apenas o hash do token.
2. O link abre a tela de nova senha no frontend, que confere o token
   (BuscarPedidoValido) e envia a nova senha (RedefinirSenha).
3. Ao trocar a senha, o token e os demais pedidos sao invalidados e
   todas as sessoes abertas da conta sao encerradas.

A resposta para o e-mail e sempre a mesma, exista a conta ou nao, para
nao revelar quem esta cadastrado.
"""

import hashlib
import logging
import secrets
from datetime import datetime, timedelta
from html import escape

from werkzeug.security import generate_password_hash

from app.core.config import settings
from app.models.usuario import RedefinicaoSenhaModel, SessaoModel, UsuarioModel
from app.services.email import EnviarEmail, ErroEnvioEmail


logger = logging.getLogger(__name__)

JANELA_LIMITE = timedelta(hours=1)


def HashToken(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _MontarEmail(usuario, link):
    minutos = settings.REDEFINICAO_SENHA_MINUTOS
    nome = usuario.nome.split()[0] if usuario.nome else ""

    texto = (
        f"Olá, {nome}!\n\n"
        "Recebemos um pedido para redefinir a senha da sua conta no OpenRoute.\n"
        f"Para criar uma nova senha, acesse o link abaixo (válido por {minutos} minutos):\n\n"
        f"{link}\n\n"
        "Se você não fez esse pedido, ignore este e-mail: sua senha continua a mesma.\n\n"
        "Equipe OpenRoute"
    )

    html = f"""\
<div style="font-family:Arial,sans-serif;max-width:520px;color:#133f33">
  <h2 style="margin:0 0 16px">Redefinição de senha</h2>
  <p>Olá, {escape(nome)}!</p>
  <p>Recebemos um pedido para redefinir a senha da sua conta no <strong>OpenRoute</strong>.</p>
  <p style="margin:24px 0">
    <a href="{escape(link, quote=True)}"
       style="background:#b94e39;color:#fffaf3;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">
      Criar nova senha
    </a>
  </p>
  <p style="font-size:14px;color:#4d665c">O link vale por {minutos} minutos e só pode ser usado uma vez.</p>
  <p style="font-size:14px;color:#4d665c">Se você não fez esse pedido, ignore este e-mail: sua senha continua a mesma.</p>
</div>"""

    return texto, html


def _LimiteAtingido(db, usuario, ipOrigem, agora):
    inicio = agora - JANELA_LIMITE

    pedidosConta = db.query(RedefinicaoSenhaModel).filter(
        RedefinicaoSenhaModel.usuario_id == usuario.id,
        RedefinicaoSenhaModel.criado_em >= inicio,
    ).count()

    if pedidosConta >= settings.REDEFINICAO_LIMITE_POR_CONTA:
        return True

    if ipOrigem:
        pedidosIp = db.query(RedefinicaoSenhaModel).filter(
            RedefinicaoSenhaModel.ip_origem == ipOrigem,
            RedefinicaoSenhaModel.criado_em >= inicio,
        ).count()

        if pedidosIp >= settings.REDEFINICAO_LIMITE_POR_IP:
            return True

    return False


def _InvalidarPedidosAbertos(db, usuarioId, agora):
    db.query(RedefinicaoSenhaModel).filter(
        RedefinicaoSenhaModel.usuario_id == usuarioId,
        RedefinicaoSenhaModel.usado_em.is_(None),
    ).update(
        {RedefinicaoSenhaModel.usado_em: agora},
        synchronize_session=False
    )


def SolicitarRedefinicao(db, email, ipOrigem=None, agora=None):
    """Envia o link de redefinicao, se a conta existir e estiver ativa.

    Retorna True se um e-mail foi enviado (so para testes e logs:
    a API responde igual nos dois casos).
    """
    agora = agora or datetime.utcnow()

    usuario = db.query(UsuarioModel).filter(
        UsuarioModel.email == email.strip().lower()
    ).first()

    if (
        usuario is None
        or not usuario.ativo
        or usuario.anonimizado_em is not None
    ):
        return False

    if _LimiteAtingido(db, usuario, ipOrigem, agora):
        logger.warning(
            "Limite de pedidos de redefinição atingido (usuário %s).",
            usuario.id
        )
        return False

    # So o link mais recente vale.
    _InvalidarPedidosAbertos(db, usuario.id, agora)

    token = secrets.token_urlsafe(32)

    db.add(RedefinicaoSenhaModel(
        usuario_id=usuario.id,
        token_hash=HashToken(token),
        ip_origem=ipOrigem,
        criado_em=agora,
        expira_em=agora + timedelta(
            minutes=settings.REDEFINICAO_SENHA_MINUTOS
        ),
    ))
    db.commit()

    link = f"{settings.FRONTEND_URL}/redefinir-senha?token={token}"
    texto, html = _MontarEmail(usuario, link)

    try:
        EnviarEmail(
            usuario.email,
            "OpenRoute: redefinição de senha",
            texto,
            html
        )
    except ErroEnvioEmail as erro:
        # A resposta continua generica; a falha fica so no log.
        logger.error("%s (usuário %s).", erro, usuario.id)
        return False

    return True


def BuscarPedidoValido(db, token, agora=None):
    """Retorna o pedido se o token existe, nao foi usado nem expirou."""
    agora = agora or datetime.utcnow()

    pedido = db.query(RedefinicaoSenhaModel).filter(
        RedefinicaoSenhaModel.token_hash == HashToken(token),
        RedefinicaoSenhaModel.usado_em.is_(None),
        RedefinicaoSenhaModel.expira_em > agora,
    ).first()

    if pedido is None:
        return None

    usuario = pedido.usuario
    if not usuario.ativo or usuario.anonimizado_em is not None:
        return None

    return pedido


def RedefinirSenha(db, token, novaSenha, agora=None):
    """Troca a senha. Retorna False se o link for invalido ou expirado."""
    agora = agora or datetime.utcnow()

    pedido = BuscarPedidoValido(db, token, agora)
    if pedido is None:
        return False

    usuario = pedido.usuario
    usuario.senha_hash = generate_password_hash(novaSenha)

    # Uso unico: este e qualquer outro link aberto deixam de valer.
    _InvalidarPedidosAbertos(db, usuario.id, agora)

    # Quem estava logado com a senha antiga e desconectado.
    db.query(SessaoModel).filter(
        SessaoModel.usuario_id == usuario.id,
        SessaoModel.revogada_em.is_(None),
    ).update(
        {SessaoModel.revogada_em: agora},
        synchronize_session=False
    )

    db.commit()
    return True


def LimparPedidosAntigos(db, agora=None, diasRetencao=30):
    """Apaga pedidos vencidos ou usados ha mais de `diasRetencao` dias."""
    agora = agora or datetime.utcnow()
    limite = agora - timedelta(days=diasRetencao)

    return db.query(RedefinicaoSenhaModel).filter(
        RedefinicaoSenhaModel.expira_em < limite
    ).delete(synchronize_session=False)
