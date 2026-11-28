import logging

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from app.db.session import engine, SessionLocal
from app.api.validacao import ErroDeValidacao
from app.api.rotas import rotas_bp
from app.api.destinos import destinos_bp
from app.api.rotas_crud import rotas_crud_bp
from app.api.autenticacao import auth_bp
from app.api.usuarios import usuarios_bp
from app.api.privacidade import privacidade_bp
from app.core.config import settings
from app.models import usuario as _usuario_models

logging.basicConfig(level=logging.INFO)

app = Flask(__name__)
app.json.ensure_ascii = False   # mantém acentos legíveis no JSON

# C08.1: somente o frontend configurado em CORS_ORIGENS pode chamar a API.
CORS(app, origins=settings.CORS_ORIGENS)

app.register_blueprint(rotas_bp)
app.register_blueprint(destinos_bp)
app.register_blueprint(rotas_crud_bp)
app.register_blueprint(auth_bp)
app.register_blueprint(usuarios_bp)
app.register_blueprint(privacidade_bp)


@app.after_request
def AdicionarCabecalhosDeSeguranca(resposta):
    # C08.1: respostas com dados pessoais nao ficam em cache
    # e o navegador nao reinterpreta o conteudo.
    resposta.headers.setdefault("Cache-Control", "no-store")
    resposta.headers.setdefault("X-Content-Type-Options", "nosniff")
    resposta.headers.setdefault("X-Frame-Options", "DENY")
    resposta.headers.setdefault("Referrer-Policy", "no-referrer")
    return resposta


@app.errorhandler(ErroDeValidacao)
def TratarErroDeValidacao(erro):
    return jsonify({"detail": erro.erros}), 422


@app.errorhandler(HTTPException)
def TratarErroHttp(erro):
    return jsonify({"detail": erro.description}), erro.code


@app.teardown_appcontext
def FecharSessao(_erro):
    SessionLocal.remove()


try:
    with engine.connect():
        print("✅ Conectado ao banco de dados MySQL com sucesso!")
except Exception as erro:
    print(f"❌ Erro ao conectar ao banco: {erro}")
