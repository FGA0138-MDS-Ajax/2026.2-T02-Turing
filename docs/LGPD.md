# C08.1 – Segurança e LGPD (US16)

> **US16** – Como usuário, quero que meus dados sejam protegidos por lei.
> Requisito não funcional, prioridade **MUST**, Sprint 5.

Este documento descreve como o OpenRoute atende à Lei Geral de Proteção de Dados
(Lei nº 13.709/2018) e lista o que foi implementado na branch `feature/c08-seguranca-lgpd`.

## 1. Mapeamento dos dados pessoais

| Dado | Onde fica | Finalidade | Base legal (art. 7º) | Retenção |
|---|---|---|---|---|
| Nome, e-mail, telefone | `usuarios` | Identificar e autenticar o usuário | V (execução do serviço) | Enquanto a conta existir |
| Senha | `usuarios.senha_hash` (hash, nunca em texto) | Autenticação | V | Enquanto a conta existir |
| Data e versão do aceite | `usuarios.privacidade_aceita_em/versao` | Provar o consentimento (art. 8º, §2º) | II (obrigação de comprovar) | Enquanto a conta existir |
| Endereços, janelas, coordenadas | `enderecos` | Planejar as entregas | I e V | Enquanto a conta existir |
| Rotas e paradas | `rotas`, `rota_enderecos` | Histórico de rotas | I e V | Enquanto a conta existir; anonimizadas na exclusão |
| IP e navegador | `sessoes` | Segurança da sessão | IX (legítimo interesse) | 30 dias após o fim da sessão |
| Token de sessão | `sessoes.token_hash` (hash SHA-256) | Autenticação | V | Até expirar |

### Compartilhamento com terceiros (art. 9º, V)

| Serviço | O que recebe | Por quê |
|---|---|---|
| Geoportal DF | Endereço (sem nome do usuário) | Geocodificação de lotes do DF |
| Nominatim (OpenStreetMap) | Endereço (sem nome do usuário) | Geocodificação |
| OSRM | Coordenadas dos pontos | Distâncias e trajeto |
| OpenStreetMap (tiles) | Região do mapa, pedida pelo navegador | Exibir o mapa |

Nome, e-mail e telefone **não** são enviados a nenhum serviço externo.

## 2. O que foi implementado

### Direitos do titular (art. 18)

| Direito | Como o usuário exerce | Endpoint |
|---|---|---|
| Acesso e portabilidade (II e V) | Página **Privacidade → Exportar dados** (arquivo JSON) | `GET /meus-dados` |
| Eliminação e revogação do consentimento (VI e IX) | Página **Privacidade → Excluir minha conta** (pede a senha) | `DELETE /meus-dados` |
| Informação sobre compartilhamento (VII) | Página `/privacidade`, seção 4 | `GET /privacidade/politica` |
| Correção (III) | Edição de endereços no painel; dados da conta pelo ADM | já existentes |

**Anonimização na exclusão** ([app/services/privacidade.py](../app/services/privacidade.py)):

- conta: nome → "Usuário anonimizado", e-mail → `anonimizado-<id>@openroute.invalid`,
  telefone apagado, senha trocada por uma aleatória descartada, conta desativada;
- endereços cadastrados e sessões (IP/navegador) são **apagados**;
- rotas: ficam só os dados estatísticos (distância, tempo, cidade). Logradouro, número,
  complemento, CEP e referência são descaracterizados, o trajeto (`geometria`) é apagado e as
  coordenadas são arredondadas para 2 casas (~1 km);
- o e-mail original fica livre para um novo cadastro;
- o ADM não consegue reativar nem editar uma conta anonimizada (HTTP 409);
- contas ADM não podem se excluir por esse fluxo (HTTP 403), para o sistema não ficar sem administrador.

### Consentimento (arts. 8º e 9º)

- O cadastro público (`POST /auth/cadastro`) exige `"aceite_privacidade": true`. Sem isso, a API responde 422.
- O backend registra **quando** o aceite aconteceu e **qual versão** da política foi aceita
  (`POLITICA_PRIVACIDADE_VERSAO`).
- O formulário de cadastro tem uma caixa de aceite com link para a política.

### Segurança (art. 46)

| Medida | Arquivo |
|---|---|
| Logs de erro das APIs externas não incluem a URL, que continha endereço/coordenadas | [app/integracoes/erros.py](../app/integracoes/erros.py) |
| Sessões encerradas há mais de `SESSAO_RETENCAO_DIAS` são apagadas a cada login | [app/services/privacidade.py](../app/services/privacidade.py) |
| CORS restrito às origens de `CORS_ORIGENS` (antes aceitava qualquer site) | [app/main.py](../app/main.py) |
| Cabeçalhos `Cache-Control: no-store`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` | [app/main.py](../app/main.py) |
| O frontend só envia o token de login para a API do OpenRoute | [frontend/src/app/app.config.ts](../frontend/src/app/app.config.ts) |

Já existiam antes desta entrega: senha com hash (Werkzeug), token guardado como hash SHA-256,
expiração por inatividade (C01.2) e isolamento dos dados de cada usuário nas consultas.

## 3. Como atualizar um banco existente

Bancos criados antes desta versão precisam das novas colunas:

```bash
mysql -u root -p open_route < migrations/2026-11-28_c08_lgpd.sql
```

Bancos novos já recebem as colunas pelo `database.sql`.

Novas variáveis no `.env` (todas têm valor padrão; veja `.env.example`):

```
POLITICA_PRIVACIDADE_VERSAO="1.0"
SESSAO_RETENCAO_DIAS="30"
CORS_ORIGENS="http://localhost:4200,http://127.0.0.1:4200"
```

> Se o frontend rodar em outro endereço (por exemplo, GitHub Pages), inclua esse endereço em `CORS_ORIGENS`.

## 4. Testes

| Suíte | Arquivo | Casos |
|---|---|---|
| Backend (pytest + SQLite em memória) | [tests/test_privacidade.py](../tests/test_privacidade.py) | 22 |
| Frontend (Jasmine/Karma) | [privacidade.component.spec.ts](../frontend/src/app/pages/privacidade/privacidade.component.spec.ts) e caso novo em `autenticacao.component.spec.ts` | 11 |

Casos para o Roteiro de Teste (Tabela 9):

| Código | Nome | Nível | Resultado esperado |
|---|---|---|---|
| T17 | Cadastro sem aceite da política | Sistema | API recusa (422) e a tela mostra o erro |
| T18 | Exportação dos dados pessoais | Sistema | JSON com conta, endereços, rotas e sessões só do próprio usuário |
| T19 | Exclusão/anonimização da conta | Sistema | Dados pessoais apagados/anonimizados, login e token invalidados |
| T20 | Retenção de sessões | Unitário | Sessões encerradas há mais de 30 dias são apagadas |
| T21 | Logs sem dados pessoais | Unitário | Falha em API externa não registra endereço nem coordenadas |

Para rodar os testes do backend no Windows, se a política de Controle de Aplicativo bloquear a
extensão compilada do SQLAlchemy:

```powershell
python -m venv .venv
$env:DISABLE_SQLALCHEMY_CEXT='1'; .\.venv\Scripts\pip install --no-binary sqlalchemy sqlalchemy
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\python -m pytest
```
