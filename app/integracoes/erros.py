"""Descricao segura de falhas de APIs externas (C08.1 - LGPD).

As mensagens das excecoes do `requests` trazem a URL completa da
consulta, que inclui enderecos e coordenadas dos destinos. Esses dados
pessoais nao podem ir para os logs, entao so o tipo do erro e o
codigo HTTP sao mantidos.
"""

import requests


def DescreverErroHttp(erro):
    if isinstance(erro, requests.Timeout):
        return "tempo limite excedido"

    if isinstance(erro, requests.ConnectionError):
        return "falha de conexão"

    resposta = getattr(erro, "response", None)
    if resposta is not None and getattr(resposta, "status_code", None):
        return f"HTTP {resposta.status_code}"

    if isinstance(erro, ValueError):
        return "resposta inválida"

    return type(erro).__name__
