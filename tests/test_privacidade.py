"""Testes da C08.1 - Seguranca e LGPD (US16).

Usa um banco SQLite em memoria para executar de verdade as consultas
de exportacao, anonimizacao e limpeza de sessoes.
"""

import hashlib
from datetime import date, datetime, time, timedelta
from decimal import Decimal

import pytest
import requests
from flask import Flask, jsonify
from pydantic import ValidationError
from sqlalchemy import BigInteger, create_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from app.api import autenticacao as autenticacao_api
from app.api import privacidade as privacidade_api
from app.api import usuarios as usuarios_api
from app.api.validacao import ErroDeValidacao
from app.integracoes.erros import DescreverErroHttp
from app.models.base import Base
from app.models.destino import DestinoModel, StatusValidacao
from app.models.rota import RotaModel, StatusRotaEnum
from app.models.rota_endereco import RotaEnderecoModel
from app.models.usuario import PerfilModel, SessaoModel, UsuarioModel
from app.schemas.usuario import CadastroPublicoInput
from app.services import privacidade as privacidade_service


@compiles(BigInteger, "sqlite")
def _BigIntegerNoSqlite(_tipo, _compilador, **_kw):
    # No SQLite so "INTEGER PRIMARY KEY" gera id automatico
    # (no MySQL os modelos continuam BIGINT).
    return "INTEGER"


AGORA = datetime(2026, 11, 28, 12, 0, 0)
SENHA = "SenhaSegura123!"
TOKEN = "token-de-teste"


# --------------------------------------------------
# Preparacao: banco SQLite em memoria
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

    sessao.add_all([
        PerfilModel(id=1, codigo="ADM", nome="Administrador"),
        PerfilModel(id=2, codigo="USUARIO", nome="Usuario"),
    ])
    sessao.commit()

    yield sessao

    sessao.close()
    engine.dispose()


def _CriarUsuario(db, id, email, perfil_id=2):
    usuario = UsuarioModel(
        id=id,
        perfil_id=perfil_id,
        nome=f"Pessoa {id}",
        email=email,
        senha_hash=generate_password_hash(SENHA),
        telefone="61 99999-0000",
        ativo=True,
        privacidade_aceita_em=AGORA - timedelta(days=10),
        privacidade_versao="1.0",
    )
    db.add(usuario)
    db.flush()
    return usuario


def _CriarSessao(db, usuario, token=TOKEN, **campos):
    dados = dict(
        usuario_id=usuario.id,
        token_hash=hashlib.sha256(token.encode()).hexdigest(),
        ip_origem="200.100.50.25",
        user_agent="Navegador Teste",
        atividade_em=datetime.utcnow(),
        expira_em=datetime.utcnow() + timedelta(hours=1),
    )
    dados.update(campos)
    sessao = SessaoModel(**dados)
    db.add(sessao)
    db.flush()
    return sessao


@pytest.fixture
def cenario(db):
    """Motorista com endereco, rota calculada e sessao ativa,
    e um segundo motorista que nao pode ser afetado."""
    motorista = _CriarUsuario(db, 10, "motorista@example.com")
    outro = _CriarUsuario(db, 20, "outro@example.com")

    endereco = DestinoModel(
        id=100,
        usuario_id=motorista.id,
        logradouro="Rua das Flores",
        numero="123",
        complemento="Apto 4",
        bairro="Centro",
        cidade="Brasília",
        estado="DF",
        cep="70000-000",
        pais="Brasil",
        referencia="Portão azul",
        janela_inicio=time(8, 0),
        janela_fim=time(12, 0),
        latitude=Decimal("-15.7938123"),
        longitude=Decimal("-47.8827456"),
        validacao_status=StatusValidacao.VALIDADO,
    )
    enderecoOutro = DestinoModel(
        id=200,
        usuario_id=outro.id,
        logradouro="Avenida Central",
        numero="9",
        cidade="Brasília",
        estado="DF",
        cep="70000-001",
        pais="Brasil",
    )
    db.add_all([endereco, enderecoOutro])
    db.flush()

    rota = RotaModel(
        id=1000,
        usuario_id=motorista.id,
        nome="Entregas de sábado",
        data_execucao=date(2026, 11, 28),
        status=StatusRotaEnum.CALCULADA,
        distancia_total_metros=Decimal("12345.67"),
        tempo_estimado_segundos=1800,
        geometria={"type": "LineString", "coordinates": [[-47.88, -15.79]]},
        provedor_calculo="osrm",
    )
    rotaOutro = RotaModel(
        id=2000,
        usuario_id=outro.id,
        nome="Rota do outro",
        data_execucao=date(2026, 11, 28),
        geometria={"type": "LineString", "coordinates": []},
    )
    db.add_all([rota, rotaOutro])
    db.flush()

    db.add_all([
        RotaEnderecoModel(
            rota_id=rota.id,
            endereco_id=endereco.id,
            ordem_parada=1,
            logradouro="Rua das Flores",
            numero="123",
            complemento="Apto 4",
            bairro="Centro",
            cidade="Brasília",
            estado="DF",
            cep="70000-000",
            pais="Brasil",
            referencia="Portão azul",
            latitude=Decimal("-15.7938123"),
            longitude=Decimal("-47.8827456"),
        ),
        RotaEnderecoModel(
            rota_id=rotaOutro.id,
            endereco_id=enderecoOutro.id,
            ordem_parada=1,
            logradouro="Avenida Central",
            numero="9",
            cidade="Brasília",
            estado="DF",
            cep="70000-001",
            pais="Brasil",
            latitude=Decimal("-15.8000001"),
            longitude=Decimal("-47.9000001"),
        ),
    ])

    _CriarSessao(db, motorista)
    _CriarSessao(db, outro, token="token-do-outro")
    db.commit()

    return {"motorista": motorista, "outro": outro}


@pytest.fixture
def cliente(db, monkeypatch):
    app = Flask(__name__)
    app.register_blueprint(autenticacao_api.auth_bp)
    app.register_blueprint(usuarios_api.usuarios_bp)
    app.register_blueprint(privacidade_api.privacidade_bp)

    @app.errorhandler(ErroDeValidacao)
    def TratarValidacao(erro):
        return jsonify({"detail": erro.erros}), 422

    @app.errorhandler(HTTPException)
    def TratarHttp(erro):
        return jsonify({"detail": erro.description}), erro.code

    for modulo in (autenticacao_api, usuarios_api, privacidade_api):
        monkeypatch.setattr(modulo, "GetDb", lambda: db)

    return app.test_client()


def _Cabecalho(token=TOKEN):
    return {"Authorization": f"Bearer {token}"}


# --------------------------------------------------
# Consentimento no cadastro publico (art. 8)
# --------------------------------------------------

def _DadosCadastro(**extra):
    dados = {
        "nome": "Novo Motorista",
        "email": "novo@example.com",
        "senha": SENHA,
    }
    dados.update(extra)
    return dados


def test_schema_exige_campo_de_aceite():
    with pytest.raises(ValidationError):
        CadastroPublicoInput(**_DadosCadastro())


def test_schema_rejeita_aceite_falso():
    with pytest.raises(ValidationError):
        CadastroPublicoInput(**_DadosCadastro(aceite_privacidade=False))


def test_cadastro_sem_aceite_eh_rejeitado(cliente, db):
    resposta = cliente.post("/auth/cadastro", json=_DadosCadastro())

    assert resposta.status_code == 422
    assert db.query(UsuarioModel).filter_by(
        email="novo@example.com"
    ).first() is None


def test_cadastro_registra_data_e_versao_do_aceite(cliente, db):
    resposta = cliente.post(
        "/auth/cadastro",
        json=_DadosCadastro(aceite_privacidade=True)
    )

    assert resposta.status_code == 201

    usuario = db.query(UsuarioModel).filter_by(
        email="novo@example.com"
    ).one()

    assert usuario.privacidade_aceita_em is not None
    assert usuario.privacidade_versao == "1.0"


def test_politica_publica_informa_versao(cliente):
    resposta = cliente.get("/privacidade/politica")

    assert resposta.status_code == 200
    assert resposta.get_json() == {"versao": "1.0"}


# --------------------------------------------------
# Acesso e portabilidade (art. 18, II e V)
# --------------------------------------------------

def test_exportacao_exige_login(cliente):
    assert cliente.get("/meus-dados").status_code == 401


def test_exportacao_traz_todos_os_dados_do_titular(cliente, cenario):
    resposta = cliente.get("/meus-dados", headers=_Cabecalho())

    assert resposta.status_code == 200
    assert "attachment" in resposta.headers["Content-Disposition"]

    dados = resposta.get_json()

    assert dados["usuario"]["email"] == "motorista@example.com"
    assert dados["usuario"]["perfil"] == "USUARIO"
    assert dados["usuario"]["privacidade_versao"] == "1.0"
    assert "senha_hash" not in dados["usuario"]

    assert [e["id"] for e in dados["enderecos"]] == [100]
    assert dados["enderecos"][0]["janela_inicio"] == "08:00:00"
    assert dados["enderecos"][0]["validacao_status"] == "VALIDADO"

    assert [r["id"] for r in dados["rotas"]] == [1000]
    assert dados["rotas"][0]["paradas"][0]["logradouro"] == "Rua das Flores"

    assert dados["sessoes"][0]["ip_origem"] == "200.100.50.25"
    assert "token_hash" not in dados["sessoes"][0]


def test_exportacao_nao_vaza_dados_de_outro_usuario(cliente, cenario):
    dados = cliente.get("/meus-dados", headers=_Cabecalho()).get_json()
    texto = str(dados)

    assert "outro@example.com" not in texto
    assert "Avenida Central" not in texto
    assert "Rota do outro" not in texto


# --------------------------------------------------
# Eliminacao/anonimizacao (art. 18, VI)
# --------------------------------------------------

def test_exclusao_exige_senha_correta(cliente, cenario, db):
    resposta = cliente.delete(
        "/meus-dados",
        headers=_Cabecalho(),
        json={"senha": "senha-errada"}
    )

    assert resposta.status_code == 401
    assert db.get(UsuarioModel, 10).anonimizado_em is None


def test_exclusao_exige_corpo_com_senha(cliente, cenario):
    resposta = cliente.delete("/meus-dados", headers=_Cabecalho(), json={})

    assert resposta.status_code == 422


def test_adm_nao_exclui_a_propria_conta_por_aqui(cliente, db):
    adm = _CriarUsuario(db, 1, "adm@example.com", perfil_id=1)
    _CriarSessao(db, adm, token="token-adm")
    db.commit()

    resposta = cliente.delete(
        "/meus-dados",
        headers=_Cabecalho("token-adm"),
        json={"senha": SENHA}
    )

    assert resposta.status_code == 403
    assert db.get(UsuarioModel, 1).anonimizado_em is None


def test_exclusao_anonimiza_conta_e_dados(cliente, cenario, db):
    resposta = cliente.delete(
        "/meus-dados",
        headers=_Cabecalho(),
        json={"senha": SENHA}
    )

    assert resposta.status_code == 204
    db.expire_all()

    usuario = db.get(UsuarioModel, 10)
    assert usuario.nome == "Usuário anonimizado"
    assert usuario.email == "anonimizado-10@openroute.invalid"
    assert usuario.telefone is None
    assert usuario.ativo is False
    assert usuario.anonimizado_em is not None
    assert not check_password_hash(usuario.senha_hash, SENHA)

    # Enderecos e sessoes (IP/navegador) sao apagados.
    assert db.query(DestinoModel).filter_by(usuario_id=10).count() == 0
    assert db.query(SessaoModel).filter_by(usuario_id=10).count() == 0

    # A rota fica so com dados estatisticos.
    rota = db.get(RotaModel, 1000)
    assert rota.nome is None
    assert rota.geometria is None
    assert float(rota.distancia_total_metros) == pytest.approx(12345.67)

    parada = db.query(RotaEnderecoModel).filter_by(rota_id=1000).one()
    assert parada.logradouro == "ANONIMIZADO"
    assert parada.numero == "-"
    assert parada.complemento is None
    assert parada.referencia is None
    assert parada.cep == "00000-000"
    assert parada.endereco_id is None
    assert parada.cidade == "Brasília"
    assert float(parada.latitude) == pytest.approx(-15.79)
    assert float(parada.longitude) == pytest.approx(-47.88)


def test_exclusao_nao_afeta_outro_usuario(cliente, cenario, db):
    cliente.delete("/meus-dados", headers=_Cabecalho(), json={"senha": SENHA})
    db.expire_all()

    outro = db.get(UsuarioModel, 20)
    assert outro.email == "outro@example.com"
    assert outro.ativo is True
    assert db.query(DestinoModel).filter_by(usuario_id=20).count() == 1
    assert db.query(SessaoModel).filter_by(usuario_id=20).count() == 1
    assert db.get(RotaModel, 2000).nome == "Rota do outro"

    parada = db.query(RotaEnderecoModel).filter_by(rota_id=2000).one()
    assert parada.logradouro == "Avenida Central"


def test_conta_anonimizada_nao_consegue_logar(cliente, cenario):
    cliente.delete("/meus-dados", headers=_Cabecalho(), json={"senha": SENHA})

    resposta = cliente.post(
        "/auth/login",
        json={"email": "motorista@example.com", "senha": SENHA}
    )

    assert resposta.status_code == 401


def test_token_antigo_deixa_de_valer_apos_exclusao(cliente, cenario):
    cliente.delete("/meus-dados", headers=_Cabecalho(), json={"senha": SENHA})

    assert cliente.get("/meus-dados", headers=_Cabecalho()).status_code == 401


def test_email_fica_livre_para_novo_cadastro(cliente, cenario):
    cliente.delete("/meus-dados", headers=_Cabecalho(), json={"senha": SENHA})

    resposta = cliente.post(
        "/auth/cadastro",
        json=_DadosCadastro(
            email="motorista@example.com",
            aceite_privacidade=True
        )
    )

    assert resposta.status_code == 201


def test_adm_nao_pode_reativar_conta_anonimizada(cliente, cenario, db):
    adm = _CriarUsuario(db, 1, "adm@example.com", perfil_id=1)
    _CriarSessao(db, adm, token="token-adm")
    db.commit()

    cliente.delete("/meus-dados", headers=_Cabecalho(), json={"senha": SENHA})

    resposta = cliente.put(
        "/usuarios/10",
        headers=_Cabecalho("token-adm"),
        json={"ativo": True}
    )

    assert resposta.status_code == 409
    db.expire_all()
    assert db.get(UsuarioModel, 10).ativo is False


# --------------------------------------------------
# Retencao de sessoes (arts. 15 e 16)
# --------------------------------------------------

def test_limpeza_remove_apenas_sessoes_antigas(db):
    usuario = _CriarUsuario(db, 30, "sessoes@example.com")

    _CriarSessao(db, usuario, token="expirada-antiga",
                 expira_em=AGORA - timedelta(days=31))
    _CriarSessao(db, usuario, token="revogada-antiga",
                 expira_em=AGORA + timedelta(days=1),
                 revogada_em=AGORA - timedelta(days=40))
    _CriarSessao(db, usuario, token="expirada-recente",
                 expira_em=AGORA - timedelta(days=5))
    _CriarSessao(db, usuario, token="ativa",
                 expira_em=AGORA + timedelta(hours=2))
    db.commit()

    removidas = privacidade_service.LimparSessoesAntigas(db, AGORA, 30)
    db.commit()

    assert removidas == 2
    assert db.query(SessaoModel).count() == 2


def test_login_limpa_sessoes_antigas(cliente, db):
    usuario = _CriarUsuario(db, 40, "login@example.com")
    _CriarSessao(db, usuario, token="velha",
                 expira_em=datetime.utcnow() - timedelta(days=60))
    db.commit()

    resposta = cliente.post(
        "/auth/login",
        json={"email": "login@example.com", "senha": SENHA}
    )

    assert resposta.status_code == 200
    # Sobra apenas a sessao criada neste login.
    assert db.query(SessaoModel).filter_by(usuario_id=40).count() == 1


# --------------------------------------------------
# Logs sem dados pessoais
# --------------------------------------------------

def test_erro_http_nao_expoe_url_com_endereco():
    resposta = requests.Response()
    resposta.status_code = 503
    resposta.url = (
        "https://nominatim.openstreetmap.org/search"
        "?street=123+Rua+das+Flores&postalcode=70000-000"
    )
    erro = requests.HTTPError(
        f"503 Server Error for url: {resposta.url}",
        response=resposta
    )

    descricao = DescreverErroHttp(erro)

    assert descricao == "HTTP 503"
    assert "Flores" not in descricao


def test_erro_de_conexao_nao_expoe_url():
    erro = requests.ConnectionError(
        "Max retries exceeded with url: /table/v1/driving/-47.88,-15.79"
    )

    assert DescreverErroHttp(erro) == "falha de conexão"


def test_falha_no_nominatim_nao_leva_endereco_para_a_mensagem(monkeypatch):
    from app.integracoes import nominatim

    def Falhar(*_args, **_kwargs):
        raise requests.ConnectionError(
            "HTTPSConnectionPool: Max retries exceeded with url: "
            "/search?street=123+Rua+das+Flores"
        )

    monkeypatch.setattr(nominatim.requests, "get", Falhar)
    monkeypatch.setattr(nominatim, "_AguardarLimiteDeRequisicoes", lambda: None)

    with pytest.raises(nominatim.ErroNominatim) as erro:
        nominatim.GeocodificarEndereco(
            "Rua das Flores", "123", "Brasília", "DF", "70000-000"
        )

    assert "Flores" not in str(erro.value)
