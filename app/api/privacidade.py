"""Endpoints de privacidade e direitos do titular (C08.1 - LGPD)."""

from datetime import datetime

from flask import Blueprint, abort, jsonify
from werkzeug.security import check_password_hash

from app.api.autenticacao import ExigirUsuario
from app.api.validacao import LerCorpo
from app.core.config import settings
from app.db.session import GetDb
from app.schemas.usuario import ExclusaoContaInput
from app.services.privacidade import AnonimizarUsuario, ExportarDadosUsuario


privacidade_bp = Blueprint("privacidade", __name__)


@privacidade_bp.get("/privacidade/politica")
def ObterPolitica():
    # Publico: o frontend mostra a versao vigente antes do aceite.
    return jsonify({
        "versao": settings.POLITICA_PRIVACIDADE_VERSAO
    })


@privacidade_bp.get("/meus-dados")
def ExportarMeusDados():
    # Acesso e portabilidade (art. 18, II e V): o titular baixa
    # todos os seus dados em JSON.
    usuario = ExigirUsuario()

    dados = ExportarDadosUsuario(GetDb(), usuario)

    resposta = jsonify(dados)
    resposta.headers["Content-Disposition"] = (
        'attachment; filename="meus-dados-openroute.json"'
    )
    return resposta


@privacidade_bp.delete("/meus-dados")
def ExcluirMinhaConta():
    # Eliminacao (art. 18, VI): anonimiza a conta do proprio titular.
    usuario = ExigirUsuario()
    dados = LerCorpo(ExclusaoContaInput)

    if not check_password_hash(usuario.senha_hash, dados.senha):
        abort(401, description="Senha incorreta.")

    if usuario.perfil.codigo == "ADM":
        abort(
            403,
            description=(
                "Contas ADM não podem ser excluídas por aqui. "
                "Peça a outro administrador."
            )
        )

    db = GetDb()
    AnonimizarUsuario(db, usuario, datetime.utcnow())
    db.commit()

    return "", 204
