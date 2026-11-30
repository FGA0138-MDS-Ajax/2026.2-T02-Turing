import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # --- APIs externas previstas na arquitetura (OSRM, Nominatim, TomTom) ---
    OSRM_BASE_URL: str = os.getenv("OSRM_BASE_URL", "https://router.project-osrm.org")
    NOMINATIM_BASE_URL: str = os.getenv("NOMINATIM_BASE_URL", "https://nominatim.openstreetmap.org")
    NOMINATIM_USER_AGENT: str = os.getenv("NOMINATIM_USER_AGENT", "OpenRoute-MDS/1.0")
    TOMTOM_API_KEY: str = os.getenv("TOMTOM_API_KEY", "")
    TIMEOUT_API_SEGUNDOS: float = float(os.getenv("TIMEOUT_API_SEGUNDOS", "5"))

    # --- Banco de dados ---
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_PORT: str = os.getenv("DB_PORT", "3307")
    DB_USER: str = os.getenv("DB_USER", "root")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")
    DB_NAME: str = os.getenv("DB_NAME", "")

    # --- Sessão (C01.2) ---
    SESSAO_DURACAO_HORAS: int = int(os.getenv("SESSAO_DURACAO_HORAS", "12"))
    SESSAO_IDLE_MINUTOS: int = int(os.getenv("SESSAO_IDLE_MINUTOS", "30"))

    # --- Seguranca e LGPD (C08.1) ---
    # Versao vigente da Politica de Privacidade aceita no cadastro.
    POLITICA_PRIVACIDADE_VERSAO: str = os.getenv("POLITICA_PRIVACIDADE_VERSAO", "1.0")
    # Dias que sessoes encerradas (com IP e navegador) ficam guardadas.
    SESSAO_RETENCAO_DIAS: int = int(os.getenv("SESSAO_RETENCAO_DIAS", "30"))
    # Origens do frontend autorizadas a chamar a API, separadas por virgula.
    CORS_ORIGENS: list = [
        origem.strip()
        for origem in os.getenv(
            "CORS_ORIGENS",
            "http://localhost:4200,http://127.0.0.1:4200"
        ).split(",")
        if origem.strip()
    ]

    # --- Esqueci minha senha ---
    # Endereco do frontend usado no link enviado por e-mail.
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:4200").rstrip("/")
    # Validade do link de redefinicao.
    REDEFINICAO_SENHA_MINUTOS: int = int(os.getenv("REDEFINICAO_SENHA_MINUTOS", "30"))
    # Maximo de pedidos de redefinicao por conta e por IP, a cada hora.
    REDEFINICAO_LIMITE_POR_CONTA: int = int(os.getenv("REDEFINICAO_LIMITE_POR_CONTA", "3"))
    REDEFINICAO_LIMITE_POR_IP: int = int(os.getenv("REDEFINICAO_LIMITE_POR_IP", "10"))

    # --- Envio de e-mail (SMTP) ---
    # Sem SMTP_HOST o e-mail nao e enviado: o link aparece no terminal
    # do backend (modo de desenvolvimento).
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORTA: int = int(os.getenv("SMTP_PORTA", "587"))
    SMTP_USUARIO: str = os.getenv("SMTP_USUARIO", "")
    SMTP_SENHA: str = os.getenv("SMTP_SENHA", "")
    SMTP_REMETENTE: str = os.getenv("SMTP_REMETENTE", "OpenRoute <nao-responda@openroute.local>")
    # "starttls" (porta 587), "ssl" (porta 465) ou "nenhum".
    SMTP_SEGURANCA: str = os.getenv("SMTP_SEGURANCA", "starttls").lower()

    @property
    def DATABASE_URL(self) -> str:
        # Monta a URL de conexão exigida pelo SQLAlchemy para MySQL
        return f"mysql+pymysql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"


settings = Settings()
