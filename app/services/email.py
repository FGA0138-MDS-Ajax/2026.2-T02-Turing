"""Envio de e-mails do OpenRoute via SMTP.

Configuracao pelo .env (SMTP_HOST, SMTP_PORTA, SMTP_USUARIO, SMTP_SENHA,
SMTP_REMETENTE, SMTP_SEGURANCA). Sem SMTP_HOST, nada e enviado: o
conteudo vai para o terminal do backend, para testes locais.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import settings


logger = logging.getLogger(__name__)


class ErroEnvioEmail(Exception):
    """Falha ao entregar o e-mail ao servidor SMTP."""


def _MascararEmail(email):
    # LGPD: o log mostra so o inicio do endereco (ex.: gu***@gmail.com).
    usuario, _, dominio = email.partition("@")
    return f"{usuario[:2]}***@{dominio}"


def EnviarEmail(destinatario, assunto, texto, html=None):
    mensagem = EmailMessage()
    mensagem["From"] = settings.SMTP_REMETENTE
    mensagem["To"] = destinatario
    mensagem["Subject"] = assunto
    mensagem.set_content(texto)

    if html:
        mensagem.add_alternative(html, subtype="html")

    if not settings.SMTP_HOST:
        logger.warning(
            "SMTP não configurado: e-mail para %s NÃO foi enviado. "
            "Conteúdo (modo de desenvolvimento):\n%s",
            _MascararEmail(destinatario),
            texto,
        )
        return

    try:
        contexto = ssl.create_default_context()

        if settings.SMTP_SEGURANCA == "ssl":
            servidor = smtplib.SMTP_SSL(
                settings.SMTP_HOST,
                settings.SMTP_PORTA,
                context=contexto,
                timeout=settings.TIMEOUT_API_SEGUNDOS,
            )
        else:
            servidor = smtplib.SMTP(
                settings.SMTP_HOST,
                settings.SMTP_PORTA,
                timeout=settings.TIMEOUT_API_SEGUNDOS,
            )

        with servidor:
            if settings.SMTP_SEGURANCA == "starttls":
                servidor.starttls(context=contexto)

            if settings.SMTP_USUARIO:
                servidor.login(settings.SMTP_USUARIO, settings.SMTP_SENHA)

            servidor.send_message(mensagem)

    except (smtplib.SMTPException, OSError) as erro:
        raise ErroEnvioEmail(
            f"Falha ao enviar e-mail: {type(erro).__name__}"
        ) from erro

    logger.info("E-mail enviado para %s.", _MascararEmail(destinatario))
