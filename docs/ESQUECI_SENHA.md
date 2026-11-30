# Esqueci minha senha

O usuário clica em **Esqueci minha senha** na tela de login, informa o e-mail e recebe um link
para criar uma nova senha. O link vale por 30 minutos e só pode ser usado uma vez.

## Como funciona

1. **Login → "Esqueci minha senha"**: o usuário digita o e-mail (`POST /auth/esqueci-senha`).
   - A resposta é sempre a mesma, exista a conta ou não, para não revelar quem está cadastrado.
   - Se a conta existir e estiver ativa, o backend gera um token aleatório, guarda **só o hash** dele na
     tabela `redefinicoes_senha` e envia o e-mail com o link `FRONTEND_URL/redefinir-senha?token=...`.
2. **Link do e-mail → `/redefinir-senha`**: a tela confere o link (`POST /auth/redefinir-senha/validar`)
   e tira o token da barra de endereço.
3. **Nova senha**: o usuário digita e confirma a senha (`POST /auth/redefinir-senha`). O backend troca a senha,
   invalida o link e **encerra todas as sessões abertas** da conta.

## Segurança

| Proteção | Como |
|---|---|
| Token impossível de adivinhar | `secrets.token_urlsafe(32)` (256 bits) |
| Banco não guarda o token | Só o hash SHA-256, como nas sessões |
| Validade limitada | `REDEFINICAO_SENHA_MINUTOS` (padrão 30) |
| Uso único | O link é marcado como usado; um pedido novo invalida os anteriores |
| Não revela contas | Mesma resposta para e-mail cadastrado ou não |
| Limite de tentativas | 3 pedidos por conta e 10 por IP a cada hora (configurável) |
| Contas bloqueadas | Conta desativada ou anonimizada não recebe nem usa link |
| Sessões antigas | Todas são encerradas ao trocar a senha |
| LGPD | Pedidos vencidos há mais de 30 dias são apagados; excluir a conta apaga os pedidos; o log mostra o e-mail mascarado |

## Configurar o envio de e-mail

**Sem configurar nada** (desenvolvimento): o e-mail não é enviado e o link aparece no terminal do backend:

```
WARNING:app.services.email:SMTP não configurado: e-mail para ma***@gmail.com NÃO foi enviado.
...
http://localhost:4200/redefinir-senha?token=...
```

Basta copiar o link e abrir no navegador.

**Para enviar de verdade com Gmail**, coloque no `.env`:

```
SMTP_HOST="smtp.gmail.com"
SMTP_PORTA="587"
SMTP_SEGURANCA="starttls"
SMTP_USUARIO="conta.do.projeto@gmail.com"
SMTP_SENHA="senha-de-app-de-16-letras"
SMTP_REMETENTE="OpenRoute <conta.do.projeto@gmail.com>"
FRONTEND_URL="http://localhost:4200"
```

A `SMTP_SENHA` **não é a senha normal** da conta Google. É uma "senha de app":

1. Ative a verificação em duas etapas da conta Google.
2. Acesse https://myaccount.google.com/apppasswords e crie uma senha de app.
3. Cole os 16 caracteres em `SMTP_SENHA`.

Outros provedores (Outlook, Brevo, Mailtrap etc.) funcionam do mesmo jeito: troque host, porta e credenciais.
Para porta 465 use `SMTP_SEGURANCA="ssl"`.

> Nunca commite o `.env` com a senha. Ele já está no `.gitignore`.

## Banco de dados

Bancos existentes precisam da nova tabela (uma vez):

```bash
mysql -u root -p open_route < migrations/2026-11-29_esqueci_senha.sql
```

Bancos novos já a recebem pelo `database.sql`.

## Testes

| Suíte | Arquivo | Casos novos |
|---|---|---|
| Backend | `tests/test_redefinicao_senha.py` | 25 |
| Frontend | `redefinir-senha.component.spec.ts`, `autenticacao.component.spec.ts`, `autenticacao.service.spec.ts` | 22 |

| Código | Nome | Nível | Resultado esperado |
|---|---|---|---|
| T22 | Pedido de redefinição | Sistema | E-mail com link enviado; mesma resposta para e-mail não cadastrado |
| T23 | Redefinição com link válido | Sistema | Senha trocada, sessões antigas encerradas, login com a nova senha |
| T24 | Link expirado ou já usado | Sistema | Sistema recusa e pede um novo link |
| T25 | Limite de pedidos | Integração | Após 3 pedidos na hora, novos e-mails não são enviados |
| T26 | Falha no servidor de e-mail | Integração | Usuário recebe a resposta padrão e a falha vai para o log |
