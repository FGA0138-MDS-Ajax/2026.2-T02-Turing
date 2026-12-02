
import hashlib
import secrets
from datetime import datetime, timedelta

from flask import Blueprint, jsonify, request, g, abort
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app.api.validacao import LerCorpo
from app.core.config import settings
from app.db.session import GetDb
from app.models.usuario import UsuarioModel, SessaoModel, PerfilModel
from app.schemas.usuario import (
    CadastroPublicoInput,
    EsqueciSenhaInput,
    LoginInput,
    RedefinirSenhaInput,
    TokenRedefinicaoInput,
)
from app.services.privacidade import LimparSessoesAntigas
from app.services import redefinicao_senha


auth_bp = Blueprint("autenticacao", __name__, url_prefix="/auth")


def _HashToken(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


@auth_bp.post("/cadastro")
def CadastroPublico():
    # Cadastro público exclusivo para motoristas (USUARIO).
    # Não exige login e não permite escolher o perfil.
    dados = LerCorpo(CadastroPublicoInput)
    db = GetDb()

    email = str(dados.email).lower()

    # Uma conta desativada também continua ocupando o e-mail.
    existente = db.query(UsuarioModel).filter(
        UsuarioModel.email == email
    ).first()

    if existente:
        abort(409, description="Já existe uma conta com esse e-mail.")

    perfil = db.query(PerfilModel).filter(
        PerfilModel.codigo == "USUARIO"
    ).first()

    if not perfil:
        abort(
            500,
            description="Perfil USUARIO não cadastrado. Execute database.sql."
        )

    novo = UsuarioModel(
        perfil_id=perfil.id,
        nome=dados.nome.strip(),
        email=email,
        senha_hash=generate_password_hash(dados.senha),
        telefone=dados.telefone,
        ativo=True,
        # LGPD (C08.1): registra quando e qual versao da politica foi aceita.
        privacidade_aceita_em=datetime.utcnow(),
        privacidade_versao=settings.POLITICA_PRIVACIDADE_VERSAO
    )

    db.add(novo)

    try:
        db.commit()
        db.refresh(novo)
    except IntegrityError:
        db.rollback()
        abort(409, description="Já existe uma conta com esse e-mail.")

    return jsonify({
        "id": novo.id,
        "nome": novo.nome,
        "email": novo.email,
        "telefone": novo.telefone,
        "perfil": novo.perfil.codigo,
        "ativo": novo.ativo
    }), 201


@auth_bp.post("/login")
def Login():
    dados = LerCorpo(LoginInput)
    db = GetDb()

    usuario = db.query(UsuarioModel).filter(
        UsuarioModel.email == dados.email
    ).first()

    if (
        not usuario
        or not usuario.ativo
        or not check_password_hash(usuario.senha_hash, dados.senha)
    ):
        abort(401, description="E-mail ou senha inválidos.")

    agora = datetime.utcnow()
    token = secrets.token_urlsafe(48)

    sessao = SessaoModel(
        usuario_id=usuario.id,
        token_hash=_HashToken(token),
        ip_origem=request.remote_addr,
        user_agent=request.headers.get("User-Agent"),
        atividade_em=agora,
        expira_em=agora + timedelta(
            hours=settings.SESSAO_DURACAO_HORAS
        )
    )

    usuario.ultimo_acesso_em = agora

    # LGPD (C08.1): descarta sessoes antigas, que guardam IP e navegador.
    LimparSessoesAntigas(db, agora, settings.SESSAO_RETENCAO_DIAS)
    redefinicao_senha.LimparPedidosAntigos(
        db, agora, settings.SESSAO_RETENCAO_DIAS
    )

    db.add(sessao)
    db.commit()

    return jsonify({
        "token": token,
        "tipo": "Bearer",
        "expira_em": sessao.expira_em.isoformat(),
        "usuario": {
            "id": usuario.id,
            "nome": usuario.nome,
            "email": usuario.email,
            "perfil": usuario.perfil.codigo
        }
    })


@auth_bp.post("/logout")
def Logout():
    token = _TokenDoHeader()
    db = GetDb()

    sessao = db.query(SessaoModel).filter(
        SessaoModel.token_hash == _HashToken(token),
        SessaoModel.revogada_em.is_(None)
    ).first()

    if sessao:
        sessao.revogada_em = datetime.utcnow()
        db.commit()

    return "", 204


MENSAGEM_ESQUECI_SENHA = (
    "Se o e-mail estiver cadastrado, você receberá um link "
    "para criar uma nova senha."
)
MENSAGEM_LINK_INVALIDO = (
    "Link inválido ou expirado. Peça um novo em \"Esqueci minha senha\"."
)


@auth_bp.post("/esqueci-senha")
def EsqueciSenha():
    # Resposta sempre igual, exista a conta ou nao,
    # para nao revelar quais e-mails estao cadastrados.
    dados = LerCorpo(EsqueciSenhaInput)

    redefinicao_senha.SolicitarRedefinicao(
        GetDb(),
        str(dados.email),
        ipOrigem=request.remote_addr
    )

    return jsonify({"detail": MENSAGEM_ESQUECI_SENHA}), 202


@auth_bp.post("/redefinir-senha/validar")
def ValidarLinkRedefinicao():
    # A tela de nova senha confere o link antes de mostrar o formulario.
    dados = LerCorpo(TokenRedefinicaoInput)

    if redefinicao_senha.BuscarPedidoValido(GetDb(), dados.token) is None:
        abort(400, description=MENSAGEM_LINK_INVALIDO)

    return jsonify({"valido": True})


@auth_bp.post("/redefinir-senha")
def RedefinirSenha():
    dados = LerCorpo(RedefinirSenhaInput)

    if not redefinicao_senha.RedefinirSenha(
        GetDb(), dados.token, dados.nova_senha
    ):
        abort(400, description=MENSAGEM_LINK_INVALIDO)

    return "", 204


def _TokenDoHeader():
    cabecalho = request.headers.get("Authorization", "")

    if not cabecalho.startswith("Bearer "):
        abort(401, description="Autenticação necessária.")

    return cabecalho[7:].strip()


def _SessaoExpiradaPorInatividade(sessao, agora, idleMinutos):
    """Verifica se a sessão excedeu o limite de inatividade."""
    if sessao.atividade_em is None:
        return True

    return sessao.atividade_em < agora - timedelta(
        minutes=idleMinutos
    )


def ExigirUsuario():
    token = _TokenDoHeader()
    agora = datetime.utcnow()
    db = GetDb()

    sessao = db.query(SessaoModel).filter(
        SessaoModel.token_hash == _HashToken(token),
        SessaoModel.revogada_em.is_(None),
        SessaoModel.expira_em > agora
    ).first()

    if not sessao or not sessao.usuario.ativo:
        abort(401, description="Sessão inválida ou expirada.")

    if _SessaoExpiradaPorInatividade(
        sessao,
        agora,
        settings.SESSAO_IDLE_MINUTOS
    ):
        sessao.revogada_em = agora
        db.commit()
        abort(401, description="Sessão expirada por inatividade.")

    sessao.atividade_em = agora
    db.commit()

    g.usuario = sessao.usuario
    return sessao.usuario


def ExigirAdm():
    usuario = ExigirUsuario()

    if usuario.perfil.codigo != "ADM":
        abort(
            403,
            description="Apenas o ADM pode administrar usuários."
        )

    return usuario


def ExigirUsuarioOperacional():
    usuario = ExigirUsuario()

    if usuario.perfil.codigo != "USUARIO":
        abort(
            403,
            description="Esta funcionalidade é exclusiva do perfil Usuário."
        )

    return usuario
