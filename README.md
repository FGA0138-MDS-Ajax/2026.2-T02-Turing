# OpenRoute — Otimização de Rotas de Entrega

Projeto desenvolvido pela **equipe Turing** para a disciplina **Métodos de Desenvolvimento de Software (FGA0138)** da Universidade de Brasília, no segundo semestre de 2026.

## Sobre o projeto

O **OpenRoute** é uma aplicação web para planejar rotas com múltiplas entregas. O motorista cadastra endereços, define um ponto de partida e retorno, seleciona as entregas e informa a data e a hora de saída. O sistema calcula uma sequência de atendimento considerando as janelas de horário das entregas e exibe o trajeto, a ordem das paradas e os horários previstos em um mapa.

O cálculo utiliza dados de distância e tempo do **OSRM**. Quando o serviço está indisponível, o sistema pode recorrer a estimativas baseadas na fórmula de **Haversine**, identificando a rota como aproximada. A solução utiliza heurísticas e **não garante encontrar a solução ótima global**.

## Funcionalidades

- Cadastro público de usuários com perfil **USUARIO** (motorista), autenticação e encerramento de sessão.
- Painel **ADM** para gerenciamento de contas e perfis de acesso.
- Recuperação de senha por e-mail, com link temporário e de uso único.
- Cadastro, consulta, edição e exclusão de endereços associados ao motorista autenticado.
- Geocodificação automática de endereços, utilizando Geoportal DF e Nominatim.
- Cálculo de rotas com origem fixa, retorno à origem e janelas de horário para as entregas.
- Visualização do trajeto no mapa, da sequência das paradas, da distância, da duração e dos horários previstos.
- Recursos de privacidade, como consulta à política, exportação dos próprios dados e exclusão de conta.

**Perfis disponíveis:** `ADM` e `USUARIO`. O perfil `USUARIO` corresponde ao motorista. **Não há perfil Cliente** nesta versão.

As rotas calculadas são registradas no banco e podem ser consultadas pela API. A interface do motorista **não dispõe de uma tela de histórico de rotas** nesta versão.

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Frontend | Angular 19, TypeScript, HTML, CSS, Leaflet e OpenStreetMap |
| Backend | Python 3, Flask, Pydantic e SQLAlchemy |
| Banco principal | MySQL ou MariaDB compatível |
| Integrações externas | OSRM, Geoportal DF, Nominatim e SMTP |
| Comunicação | API REST com JSON sobre HTTP |
| Testes | pytest (backend), Jasmine e Karma (frontend) |
| Versionamento | Git e GitHub |

Alguns testes automatizados do backend utilizam **SQLite em memória**, sem substituir o MySQL como banco principal da aplicação.

## Estrutura do repositório

```text
.
├── app/                 # Backend Flask
├── frontend/            # Aplicação Angular
├── tests/               # Testes automatizados do backend
├── migrations/          # Migrações SQL para bancos já existentes
├── docs/                # Documentação do projeto
├── database.sql         # Criação inicial do banco (somente banco novo)
├── criar_adm.py         # Criação da primeira conta administradora
├── requirements.txt     # Dependências Python
├── .env.example         # Exemplo de configuração, sem credenciais reais
└── README.md
```

## Pré-requisitos

- **Python 3** e `pip`.
- **Node.js** e `npm`, compatíveis com Angular 19.
- **MySQL 8.0.16+** ou **MariaDB 10.4+**, com o serviço iniciado.
- Acesso à internet para os serviços externos de roteamento e geocodificação.
- Git, caso deseje clonar o repositório.

Os comandos a seguir usam **PowerShell (Windows)** e devem ser executados na raiz do repositório, salvo indicação contrária.

## Instalação e execução

### 1. Obter o código

Clone o repositório ou abra a pasta do projeto já baixado. As instruções abaixo devem ser executadas na **versão atualizada** do código.

### 2. Configurar o banco de dados

Inicie o servidor MySQL/MariaDB e ajuste a porta e as credenciais de acordo com o seu ambiente. No ambiente de desenvolvimento da equipe, foi utilizada a porta `3307`; em outras instalações, ela pode ser diferente.

**Apenas para instalação nova, com banco vazio**, execute na raiz do projeto:

```powershell
mysql -u root -p -P 3307 -e "source database.sql"
```

O arquivo `database.sql` cria a estrutura inicial e os perfis `ADM` e `USUARIO`. **Não o execute sobre um banco que já esteja em uso:** ele não é um script de atualização e contém instruções de criação de tabelas.

Se o banco já existir, faça backup e verifique as migrações necessárias na pasta `migrations/`. As migrações de LGPD e recuperação de senha destinam-se a bancos criados antes da inclusão dessas estruturas. Não as reaplique indiscriminadamente.

### 3. Preparar o backend

Na raiz do projeto:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Se o ambiente virtual já existir ou o arquivo `.env` já estiver configurado, **não é necessário recriá-los ou sobrescrevê-los**.

Abra o arquivo `.env` e configure, no mínimo:

```dotenv
DB_HOST="localhost"
DB_PORT="3307"
DB_USER="root"
DB_PASSWORD="sua_senha_local"
DB_NAME="open_route"
FRONTEND_URL="http://localhost:4200"
CORS_ORIGENS="http://localhost:4200,http://127.0.0.1:4200"
```

Os valores acima são exemplos: substitua-os pelos do seu ambiente. **Nunca publique o arquivo `.env` nem senhas e tokens reais.**

Para criar a **primeira conta ADM**, preencha também `ADM_NOME`, `ADM_EMAIL` e `ADM_SENHA` no `.env` e execute **uma única vez**, após a criação do banco:

```powershell
python criar_adm.py
```

Depois, inicie a API:

```powershell
python -m flask --app app.main run --debug --port 5000
```

Verifique a API em <http://127.0.0.1:5000/health>.

> A opção `--debug` destina-se ao desenvolvimento local, não à implantação em produção.

### 4. Preparar o frontend

Abra **outro terminal** na raiz do projeto e execute:

```powershell
cd frontend
npm ci
npm start
```

A aplicação fica disponível em <http://localhost:4200/>. No código do frontend, a URL da API está configurada em `frontend/src/app/config/api.config.ts`; para a execução local, ela deve apontar para `http://127.0.0.1:5000`.

**Os dois servidores precisam estar ativos:** Angular na porta `4200` e Flask na porta `5000`.

### 5. Recuperação de senha por e-mail (opcional)

O fluxo de recuperação de senha usa as configurações SMTP do `.env` (`SMTP_HOST`, `SMTP_PORTA`, `SMTP_SEGURANCA`, `SMTP_USUARIO`, `SMTP_SENHA` e `SMTP_REMETENTE`).

- Com SMTP configurado, o sistema envia o link ao e-mail do usuário.
- Sem `SMTP_HOST`, no modo de desenvolvimento, o link de recuperação é registrado no terminal do backend e **não é enviado por e-mail**.

Consulte [Esqueci minha senha](docs/ESQUECI_SENHA.md) para detalhes. Não exponha tokens de redefinição ou credenciais em prints e commits.

## Fluxo principal de utilização

1. Cadastre uma conta de motorista ou faça login.
2. Cadastre endereços; o sistema tenta obter automaticamente suas coordenadas.
3. Selecione um endereço de origem/retorno e as entregas a serem atendidas.
4. Informe a data e a hora de saída. Cada entrega selecionada deve possuir uma janela de horário completa.
5. Solicite o cálculo da rota e confira a sequência, o cronograma e o trajeto no mapa.

O sistema pode considerar espera quando o motorista chega antes do início da janela. Se não encontrar uma sequência viável que respeite todas as janelas, informa a impossibilidade do cálculo.

## Principais endpoints

| Método | Endpoint | Finalidade |
| --- | --- | --- |
| `GET` | `/health` | Verificação de saúde da API |
| `POST` | `/auth/cadastro` | Cadastro público de motorista |
| `POST` | `/auth/login` | Autenticação |
| `POST` | `/auth/logout` | Encerramento da sessão |
| `POST` | `/auth/esqueci-senha` | Solicitação de recuperação de senha |
| `POST` | `/auth/redefinir-senha` | Definição de nova senha |
| `GET`, `POST` | `/destinos` | Listagem e cadastro de endereços |
| `PUT`, `DELETE` | `/destinos/{id}` | Atualização e remoção de endereço |
| `POST` | `/calcular-rota` | Cálculo da rota com origem e entregas |
| `GET` | `/rotas` | Consulta de rotas registradas por API |
| `GET`, `POST` | `/usuarios` | Gestão administrativa de usuários |
| `GET`, `PUT`, `DELETE` | `/usuarios/{id}` | Operações administrativas sobre usuário |
| `GET` | `/privacidade/politica` | Consulta à política de privacidade |
| `GET`, `DELETE` | `/meus-dados` | Exportação de dados ou exclusão da conta |

As rotas privadas exigem autenticação e respeitam as permissões de perfil. Para detalhes dos corpos de requisição, consulte o código da API e os documentos técnicos do repositório.

## Testes

### Backend

Na raiz, com o ambiente Python ativo:

```powershell
python -m pytest -q
```

Para executar um arquivo específico:

```powershell
python -m pytest tests/test_calcular_rota.py -v
```

### Frontend

Em outro terminal:

```powershell
cd frontend
npm test -- --watch=false
```

O frontend utiliza Jasmine e Karma; é necessário um navegador compatível configurado para executar os testes. **Resultados e totais de testes devem ser informados a partir de execuções reais**, não presumidos pelo README.

## Documentação

- [Visão do Produto e do Projeto — versão 4.1](docs/Visao_Produto_Projeto_v4.1.pdf)
- [Documento de Arquitetura — versão 4.1](docs/Documento_Arquitetura_v4.1.pdf)
- [Privacidade e LGPD](docs/LGPD.md)
- [Recuperação de senha](docs/ESQUECI_SENHA.md)

## Limitações desta versão

O produto se concentra no **planejamento das rotas**, sem acompanhamento em tempo real da execução das entregas, alertas, ocorrências, capacidade de carga, múltiplos veículos ou dados de trânsito em tempo real. O histórico de rotas existe na API, mas não possui uma tela dedicada no painel do motorista.

## Equipe e contexto acadêmico

**Equipe Turing — Universidade de Brasília (UnB), FGA0138 — Métodos de Desenvolvimento de Software, 2026.2.**

O projeto foi desenvolvido de forma incremental, com versionamento no GitHub e documentação de visão, arquitetura, testes e planejamento.
