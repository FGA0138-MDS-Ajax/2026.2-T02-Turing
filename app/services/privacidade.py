"""Regras de privacidade do OpenRoute (C08.1 - Seguranca e LGPD).

Implementa os direitos do titular previstos no art. 18 da LGPD
(Lei 13.709/2018) e a eliminacao de dados ao fim do tratamento (art. 16):

- ExportarDadosUsuario: acesso e portabilidade dos dados pessoais;
- AnonimizarUsuario: eliminacao/anonimizacao a pedido do titular;
- LimparSessoesAntigas: retencao limitada de IP e navegador das sessoes.
"""

import enum
import secrets
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy import func, null, select
from sqlalchemy.orm import selectinload
from werkzeug.security import generate_password_hash

from app.models.destino import DestinoModel
from app.models.rota import RotaModel
from app.models.rota_endereco import RotaEnderecoModel
from app.models.usuario import RedefinicaoSenhaModel, SessaoModel


NOME_ANONIMO = "Usuário anonimizado"
TEXTO_ANONIMO = "ANONIMIZADO"
CEP_ANONIMO = "00000-000"

# Duas casas decimais (~1 km) mantem a regiao para estatistica
# sem identificar o endereco exato.
CASAS_DECIMAIS_ANONIMAS = 2

CAMPOS_USUARIO = (
    "id", "nome", "email", "telefone", "ativo",
    "ultimo_acesso_em", "privacidade_aceita_em",
    "privacidade_versao", "criado_em", "atualizado_em",
)

CAMPOS_ENDERECO = (
    "id", "logradouro", "numero", "complemento", "bairro",
    "cidade", "estado", "cep", "pais", "referencia",
    "janela_inicio", "janela_fim", "latitude", "longitude",
    "validacao_status", "provedor_geocodificacao",
    "geocodificado_em", "criado_em", "atualizado_em",
)

CAMPOS_ROTA = (
    "id", "nome", "data_execucao", "status",
    "distancia_total_metros", "tempo_estimado_segundos",
    "provedor_calculo", "calculada_em", "criada_em",
)

CAMPOS_PARADA = (
    "ordem_parada", "logradouro", "numero", "complemento",
    "bairro", "cidade", "estado", "cep", "pais", "referencia",
    "latitude", "longitude", "janela_inicio", "janela_fim",
    "chegada_prevista", "saida_prevista",
)

CAMPOS_SESSAO = (
    "ip_origem", "user_agent", "criada_em",
    "atividade_em", "expira_em", "revogada_em",
)


def _ValorJson(valor):
    """Converte tipos do banco para valores aceitos em JSON."""
    if isinstance(valor, enum.Enum):
        return valor.value

    if isinstance(valor, Decimal):
        return float(valor)

    if isinstance(valor, (datetime, date, time)):
        return valor.isoformat()

    return valor


def _Extrair(objeto, campos):
    return {
        campo: _ValorJson(getattr(objeto, campo, None))
        for campo in campos
    }


def ExportarDadosUsuario(db, usuario, agora=None):
    """Reune todos os dados pessoais do titular em formato estruturado."""
    agora = agora or datetime.utcnow()

    enderecos = (
        db.query(DestinoModel)
        .filter(DestinoModel.usuario_id == usuario.id)
        .order_by(DestinoModel.id)
        .all()
    )

    rotas = (
        db.query(RotaModel)
        .options(selectinload(RotaModel.enderecos))
        .filter(RotaModel.usuario_id == usuario.id)
        .order_by(RotaModel.id)
        .all()
    )

    sessoes = (
        db.query(SessaoModel)
        .filter(SessaoModel.usuario_id == usuario.id)
        .order_by(SessaoModel.criada_em)
        .all()
    )

    dadosUsuario = _Extrair(usuario, CAMPOS_USUARIO)
    dadosUsuario["perfil"] = usuario.perfil.codigo

    return {
        "gerado_em": _ValorJson(agora),
        "base_legal": (
            "Art. 18, II e V, da Lei 13.709/2018 (LGPD): "
            "acesso e portabilidade dos dados pessoais."
        ),
        "usuario": dadosUsuario,
        "enderecos": [
            _Extrair(endereco, CAMPOS_ENDERECO)
            for endereco in enderecos
        ],
        "rotas": [
            {
                **_Extrair(rota, CAMPOS_ROTA),
                "paradas": [
                    _Extrair(parada, CAMPOS_PARADA)
                    for parada in rota.enderecos
                ],
            }
            for rota in rotas
        ],
        "sessoes": [
            _Extrair(sessao, CAMPOS_SESSAO)
            for sessao in sessoes
        ],
    }


def AnonimizarUsuario(db, usuario, agora=None):
    """Remove os dados pessoais do titular de forma irreversivel.

    - Conta: nome, e-mail, telefone e senha sao substituidos e a
      conta fica desativada (o registro e mantido por causa das
      chaves estrangeiras das rotas).
    - Enderecos cadastrados e sessoes (IP/navegador) sao apagados.
    - Rotas: mantem apenas dados estatisticos (distancia, tempo,
      cidade); o trajeto exato e os enderecos sao descaracterizados.

    Nao faz commit: quem chama decide quando confirmar a transacao.
    """
    agora = agora or datetime.utcnow()

    rotasDoUsuario = select(RotaModel.id).where(
        RotaModel.usuario_id == usuario.id
    )

    db.query(RotaEnderecoModel).filter(
        RotaEnderecoModel.rota_id.in_(rotasDoUsuario)
    ).update(
        {
            RotaEnderecoModel.endereco_id: None,
            RotaEnderecoModel.logradouro: TEXTO_ANONIMO,
            RotaEnderecoModel.numero: "-",
            RotaEnderecoModel.complemento: None,
            RotaEnderecoModel.bairro: None,
            RotaEnderecoModel.cep: CEP_ANONIMO,
            RotaEnderecoModel.referencia: None,
            RotaEnderecoModel.latitude: func.round(
                RotaEnderecoModel.latitude,
                CASAS_DECIMAIS_ANONIMAS
            ),
            RotaEnderecoModel.longitude: func.round(
                RotaEnderecoModel.longitude,
                CASAS_DECIMAIS_ANONIMAS
            ),
        },
        synchronize_session=False
    )

    db.query(RotaModel).filter(
        RotaModel.usuario_id == usuario.id
    ).update(
        {
            RotaModel.nome: None,
            RotaModel.geometria: null(),
        },
        synchronize_session=False
    )

    db.query(DestinoModel).filter(
        DestinoModel.usuario_id == usuario.id
    ).delete(synchronize_session=False)

    db.query(SessaoModel).filter(
        SessaoModel.usuario_id == usuario.id
    ).delete(synchronize_session=False)

    # Links de "Esqueci minha senha" (guardam IP) tambem sao apagados.
    db.query(RedefinicaoSenhaModel).filter(
        RedefinicaoSenhaModel.usuario_id == usuario.id
    ).delete(synchronize_session=False)

    usuario.nome = NOME_ANONIMO
    usuario.email = f"anonimizado-{usuario.id}@openroute.invalid"
    usuario.telefone = None
    # Senha aleatoria descartada: ninguem consegue entrar na conta.
    usuario.senha_hash = generate_password_hash(
        secrets.token_urlsafe(32)
    )
    usuario.ativo = False
    usuario.ultimo_acesso_em = None
    usuario.anonimizado_em = agora

    return usuario


def LimparSessoesAntigas(db, agora=None, diasRetencao=30):
    """Apaga sessoes encerradas ha mais de `diasRetencao` dias.

    Sessoes guardam IP e navegador, que sao dados pessoais;
    depois de encerradas so precisam ser mantidas por pouco tempo
    para auditoria de seguranca (art. 15 e 16 da LGPD).
    """
    agora = agora or datetime.utcnow()
    limite = agora - timedelta(days=diasRetencao)

    return db.query(SessaoModel).filter(
        (SessaoModel.expira_em < limite)
        | (SessaoModel.revogada_em < limite)
    ).delete(synchronize_session=False)
