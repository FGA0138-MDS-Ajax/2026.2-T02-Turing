"""Testes do "Esqueci minha senha" (pedido por e-mail e nova senha)."""

import hashlib
import re
import smtplib
from datetime import datetime, timedelta

import pytest
from flask import Flask, jsonify
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from app.api import autenticacao as autenticacao_api
from app.api import privacidade as privacidade_api
from app.api.validacao import ErroDeValidacao
from app.core.config import settings
from app.models.base import Base
from app.models.usuario import (
    PerfilModel,
    RedefinicaoSenhaModel,
    SessaoModel,
    UsuarioModel,
)
from app.services import email as email_service
from app.services import redefinicao_senha


@compiles(BigInteger, "sqlite")
def _BigIntegerNoSqlite(_tipo, _compilador, **_kw):
    return "INTEGER"


SENHA_ANTIGA = "SenhaAntiga123"
SENHA_NOVA = "SenhaNova456!"
EMAIL = "motorista@example.com"


# --------------------------------------------------
# Preparacao
# --------------------------------------------------

@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    sessao = sessionmaker(bind=engine)()

    sessao.add(PerfilModel(id=2, codigo="USUARIO", nome="Usuario"))
    sessao.add(UsuarioModel(
        id=10,
        perfil_id=2,
        nome="Maria Souza",
        email=EMAIL,
        senha_hash=generate_password_hash(SENHA_ANTIGA),
        ativo=True,
    ))
    sessao.commit()

    yield sessao

    sessao.close()
    engine.dispose()


@pytest.fixture
def emails(monkeypatch):
    """Captura os e-mails em vez de enviar."""
    enviados = []

    def Capturar(destinatario, assunto, texto, html=None):
        enviados.append({
            "para": destinatario,
            "assunto": assunto,
            "texto": texto,
            "html": html,
        })

    monkeypatch.setattr(redefinicao_senha, "EnviarEmail", Capturar)
    return enviados


@pytest.fixture
def cliente(db, monkeypatch):
    app = Flask(__name__)
    app.register_blueprint(autenticacao_api.auth_bp)
    app.register_blueprint(privacidade_api.privacidade_bp)

    @app.errorhandler(ErroDeValidacao)
    def TratarValidacao(erro):
        return jsonify({"detail": erro.erros}), 422

    @app.errorhandler(HTTPException)
    def TratarHttp(erro):
        return jsonify({"detail": erro.description}), erro.code

    for modulo in (autenticacao_api, privacidade_api):
        monkeypatch.setattr(modulo, "GetDb", lambda: db)

    return app.test_client()


def _TokenDoEmail(email):
    encontrado = re.search(r"redefinir-senha\?token=([\w-]+)", email["texto"])
    assert encontrado, "O e-mail deveria conter o link de redefinicao."
    return encontrado.group(1)


def _PedirLink(cliente, email=EMAIL, ip="10.0.0.1"):
    return cliente.post(
        "/auth/esqueci-senha",
        json={"email": email},
        environ_base={"REMOTE_ADDR": ip},
    )


def _Login(cliente, senha):
    return cliente.post("/auth/login", json={"email": EMAIL, "senha": senha})


# --------------------------------------------------
# Pedido do link
# --------------------------------------------------

def test_pedido_envia_email_com_link(cliente, emails, db):
    resposta = _PedirLink(cliente)

    assert resposta.status_code == 202
    assert len(emails) == 1
    assert emails[0]["para"] == EMAIL
    assert "Maria" in emails[0]["texto"]
    assert f"{settings.FRONTEND_URL}/redefinir-senha?token=" in emails[0]["texto"]
    assert "Criar nova senha" in emails[0]["html"]

    pedido = db.query(RedefinicaoSenhaModel).one()
    assert pedido.ip_origem == "10.0.0.1"
    assert pedido.usado_em is None


def test_banco_guarda_so_o_hash_do_token(cliente, emails, db):
    _PedirLink(cliente)
    token = _TokenDoEmail(emails[0])

    pedido = db.query(RedefinicaoSenhaModel).one()
    assert pedido.token_hash == hashlib.sha256(token.encode()).hexdigest()
    assert token not in pedido.token_hash


def test_link_expira_no_tempo_configurado(cliente, emails, db):
    antes = datetime.utcnow()
    _PedirLink(cliente)

    pedido = db.query(RedefinicaoSenhaModel).one()
    validade = pedido.expira_em - antes

    assert timedelta(minutes=settings.REDEFINICAO_SENHA_MINUTOS - 1) < validade
    assert validade <= timedelta(minutes=settings.REDEFINICAO_SENHA_MINUTOS, seconds=5)


def test_email_desconhecido_tem_a_mesma_resposta(cliente, emails):
    existente = _PedirLink(cliente)
    desconhecido = _PedirLink(cliente, email="ninguem@example.com")

    assert desconhecido.status_code == existente.status_code == 202
    assert desconhecido.get_json() == existente.get_json()
    # So o e-mail cadastrado recebeu mensagem.
    assert len(emails) == 1


def test_email_em_maiusculas_encontra_a_conta(cliente, emails):
    _PedirLink(cliente, email="MOTORISTA@Example.com")

    assert len(emails) == 1


def test_conta_desativada_nao_recebe_link(cliente, emails, db):
    db.get(UsuarioModel, 10).ativo = False
    db.commit()

    assert _PedirLink(cliente).status_code == 202
    assert emails == []


def test_conta_anonimizada_nao_recebe_link(cliente, emails, db):
    db.get(UsuarioModel, 10).anonimizado_em = datetime.utcnow()
    db.commit()

    assert _PedirLink(cliente).status_code == 202
    assert emails == []


def test_email_invalido_e_rejeitado(cliente, emails):
    resposta = cliente.post("/auth/esqueci-senha", json={"email": "nao-e-email"})

    assert resposta.status_code == 422
    assert emails == []


def test_novo_pedido_invalida_o_link_anterior(cliente, emails):
    _PedirLink(cliente)
    _PedirLink(cliente)
    primeiro = _TokenDoEmail(emails[0])
    segundo = _TokenDoEmail(emails[1])

    antigo = cliente.post("/auth/redefinir-senha/validar", json={"token": primeiro})
    novo = cliente.post("/auth/redefinir-senha/validar", json={"token": segundo})

    assert antigo.status_code == 400
    assert novo.status_code == 200


def test_limite_de_pedidos_por_conta(cliente, emails):
    for _ in range(settings.REDEFINICAO_LIMITE_POR_CONTA + 2):
        assert _PedirLink(cliente).status_code == 202

    assert len(emails) == settings.REDEFINICAO_LIMITE_POR_CONTA


def test_limite_de_pedidos_por_ip(cliente, emails, db, monkeypatch):
    monkeypatch.setattr(settings, "REDEFINICAO_LIMITE_POR_IP", 2)
    monkeypatch.setattr(settings, "REDEFINICAO_LIMITE_POR_CONTA", 10)

    for i in range(3):
        db.add(UsuarioModel(
            id=100 + i,
            perfil_id=2,
            nome=f"Pessoa {i}",
            email=f"pessoa{i}@example.com",
            senha_hash="x",
            ativo=True,
        ))
    db.commit()

    for i in range(3):
        _PedirLink(cliente, email=f"pessoa{i}@example.com", ip="10.9.9.9")

    assert len(emails) == 2


def test_falha_no_envio_nao_quebra_a_resposta(cliente, monkeypatch):
    def Falhar(*_args, **_kwargs):
        raise email_service.ErroEnvioEmail("Falha ao enviar e-mail: SMTPException")

    monkeypatch.setattr(redefinicao_senha, "EnviarEmail", Falhar)

    assert _PedirLink(cliente).status_code == 202


# --------------------------------------------------
# Validacao do link e nova senha
# --------------------------------------------------

def test_link_valido_e_aceito(cliente, emails):
    _PedirLink(cliente)

    resposta = cliente.post(
        "/auth/redefinir-senha/validar",
        json={"token": _TokenDoEmail(emails[0])}
    )

    assert resposta.status_code == 200
    assert resposta.get_json() == {"valido": True}


def test_link_inexistente_e_recusado(cliente):
    resposta = cliente.post(
        "/auth/redefinir-senha/validar",
        json={"token": "x" * 43}
    )

    assert resposta.status_code == 400
    assert "inválido ou expirado" in resposta.get_json()["detail"]


def test_redefinicao_troca_a_senha(cliente, emails, db):
    _PedirLink(cliente)
    token = _TokenDoEmail(emails[0])

    resposta = cliente.post(
        "/auth/redefinir-senha",
        json={"token": token, "nova_senha": SENHA_NOVA}
    )

    assert resposta.status_code == 204
    db.expire_all()
    assert check_password_hash(db.get(UsuarioModel, 10).senha_hash, SENHA_NOVA)

    assert _Login(cliente, SENHA_ANTIGA).status_code == 401
    assert _Login(cliente, SENHA_NOVA).status_code == 200


def test_link_so_pode_ser_usado_uma_vez(cliente, emails):
    _PedirLink(cliente)
    token = _TokenDoEmail(emails[0])

    primeira = cliente.post(
        "/auth/redefinir-senha",
        json={"token": token, "nova_senha": SENHA_NOVA}
    )
    segunda = cliente.post(
        "/auth/redefinir-senha",
        json={"token": token, "nova_senha": "OutraSenha789"}
    )

    assert primeira.status_code == 204
    assert segunda.status_code == 400
    assert _Login(cliente, SENHA_NOVA).status_code == 200


def test_link_expirado_e_recusado(cliente, emails, db):
    _PedirLink(cliente)
    token = _TokenDoEmail(emails[0])

    pedido = db.query(RedefinicaoSenhaModel).one()
    pedido.expira_em = datetime.utcnow() - timedelta(minutes=1)
    db.commit()

    resposta = cliente.post(
        "/auth/redefinir-senha",
        json={"token": token, "nova_senha": SENHA_NOVA}
    )

    assert resposta.status_code == 400
    assert _Login(cliente, SENHA_ANTIGA).status_code == 200


def test_nova_senha_curta_e_rejeitada(cliente, emails):
    _PedirLink(cliente)

    resposta = cliente.post(
        "/auth/redefinir-senha",
        json={"token": _TokenDoEmail(emails[0]), "nova_senha": "123"}
    )

    assert resposta.status_code == 422


def test_redefinicao_encerra_sessoes_abertas(cliente, emails, db):
    login = _Login(cliente, SENHA_ANTIGA).get_json()
    cabecalho = {"Authorization": f"Bearer {login['token']}"}
    assert cliente.get("/meus-dados", headers=cabecalho).status_code == 200

    _PedirLink(cliente)
    cliente.post(
        "/auth/redefinir-senha",
        json={"token": _TokenDoEmail(emails[0]), "nova_senha": SENHA_NOVA}
    )

    assert cliente.get("/meus-dados", headers=cabecalho).status_code == 401


def test_conta_desativada_depois_do_pedido_nao_redefine(cliente, emails, db):
    _PedirLink(cliente)
    token = _TokenDoEmail(emails[0])

    db.get(UsuarioModel, 10).ativo = False
    db.commit()

    resposta = cliente.post(
        "/auth/redefinir-senha",
        json={"token": token, "nova_senha": SENHA_NOVA}
    )

    assert resposta.status_code == 400


# --------------------------------------------------
# Retencao e LGPD
# --------------------------------------------------

def test_pedidos_antigos_sao_apagados(db):
    agora = datetime(2026, 11, 30, 12, 0, 0)
    for i, dias in enumerate((40, 31, 5)):
        db.add(RedefinicaoSenhaModel(
            usuario_id=10,
            token_hash=f"{i:064d}",
            criado_em=agora - timedelta(days=dias),
            expira_em=agora - timedelta(days=dias) + timedelta(minutes=30),
        ))
    db.commit()

    removidos = redefinicao_senha.LimparPedidosAntigos(db, agora, 30)
    db.commit()

    assert removidos == 2
    assert db.query(RedefinicaoSenhaModel).count() == 1


def test_exclusao_da_conta_apaga_pedidos(cliente, emails, db):
    _PedirLink(cliente)
    login = _Login(cliente, SENHA_ANTIGA).get_json()

    resposta = cliente.delete(
        "/meus-dados",
        headers={"Authorization": f"Bearer {login['token']}"},
        json={"senha": SENHA_ANTIGA}
    )

    assert resposta.status_code == 204
    assert db.query(RedefinicaoSenhaModel).count() == 0


# --------------------------------------------------
# Servico de e-mail
# --------------------------------------------------

def test_sem_smtp_o_email_vai_para_o_log(monkeypatch, caplog):
    monkeypatch.setattr(settings, "SMTP_HOST", "")

    with caplog.at_level("WARNING"):
        email_service.EnviarEmail(EMAIL, "Assunto", "link: http://x/token")

    assert "NÃO foi enviado" in caplog.text
    assert "http://x/token" in caplog.text
    # O endereco aparece mascarado no log.
    assert EMAIL not in caplog.text
    assert "mo***@example.com" in caplog.text


def test_com_smtp_envia_pelo_servidor(monkeypatch):
    enviados = []

    class SmtpFalso:
        def __init__(self, host, porta, timeout=None):
            self.host, self.porta = host, porta

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def starttls(self, context=None):
            enviados.append("starttls")

        def login(self, usuario, senha):
            enviados.append(("login", usuario))

        def send_message(self, mensagem):
            enviados.append(mensagem)

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.exemplo.com")
    monkeypatch.setattr(settings, "SMTP_SEGURANCA", "starttls")
    monkeypatch.setattr(settings, "SMTP_USUARIO", "conta@exemplo.com")
    monkeypatch.setattr(settings, "SMTP_SENHA", "senha-de-app")
    monkeypatch.setattr(email_service.smtplib, "SMTP", SmtpFalso)

    email_service.EnviarEmail(EMAIL, "Assunto", "Texto", "<p>Texto</p>")

    assert enviados[0] == "starttls"
    assert enviados[1] == ("login", "conta@exemplo.com")
    mensagem = enviados[2]
    assert mensagem["To"] == EMAIL
    assert mensagem["Subject"] == "Assunto"


def test_falha_de_smtp_vira_erro_de_envio(monkeypatch):
    def Recusar(*_args, **_kwargs):
        raise smtplib.SMTPConnectError(421, "indisponivel")

    monkeypatch.setattr(settings, "SMTP_HOST", "smtp.exemplo.com")
    monkeypatch.setattr(settings, "SMTP_SEGURANCA", "starttls")
    monkeypatch.setattr(email_service.smtplib, "SMTP", Recusar)

    with pytest.raises(email_service.ErroEnvioEmail):
        email_service.EnviarEmail(EMAIL, "Assunto", "Texto")
