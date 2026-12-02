
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class LoginInput(BaseModel):
    email: EmailStr
    senha: str = Field(min_length=1, max_length=200)


class UsuarioCreate(BaseModel):
    nome: str = Field(min_length=2, max_length=150)
    email: EmailStr
    senha: str = Field(min_length=8, max_length=200)
    telefone: Optional[str] = Field(default=None, max_length=25)

    # Impede que o cadastro envie campos não autorizados,
    # como perfil ou perfil_id.
    model_config = ConfigDict(extra="forbid")


class CadastroPublicoInput(UsuarioCreate):
    # LGPD (C08.1): o cadastro publico exige o aceite explicito
    # da Politica de Privacidade (art. 8, Lei 13.709/2018).
    aceite_privacidade: bool

    @field_validator("aceite_privacidade")
    @classmethod
    def ValidarAceite(cls, valor):
        if valor is not True:
            raise ValueError(
                "É necessário aceitar a Política de Privacidade."
            )
        return valor


class ExclusaoContaInput(BaseModel):
    # A senha confirma que o proprio titular pediu a exclusao.
    senha: str = Field(min_length=1, max_length=200)

    model_config = ConfigDict(extra="forbid")


class EsqueciSenhaInput(BaseModel):
    email: EmailStr

    model_config = ConfigDict(extra="forbid")


class TokenRedefinicaoInput(BaseModel):
    # token_urlsafe(32) gera 43 caracteres.
    token: str = Field(min_length=20, max_length=200)

    model_config = ConfigDict(extra="forbid")


class RedefinirSenhaInput(TokenRedefinicaoInput):
    nova_senha: str = Field(min_length=8, max_length=200)


class UsuarioUpdate(BaseModel):
    nome: Optional[str] = Field(default=None, min_length=2, max_length=150)
    email: Optional[EmailStr] = None
    telefone: Optional[str] = Field(default=None, max_length=25)
    senha: Optional[str] = Field(default=None, min_length=8, max_length=200)
    ativo: Optional[bool] = None

    # Apenas os dois perfis existentes são permitidos.
    perfil: Optional[Literal["ADM", "USUARIO"]] = None


class UsuarioResponse(BaseModel):
    id: int
    nome: str
    email: str
    telefone: Optional[str] = None
    ativo: bool
    perfil: str
    criado_em: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)
