export const ERRO_NOME_VAZIO = 'Digite um nome.';
export const ERRO_NOME_TAMANHO = 'Nome deve conter ao menos 4 caracteres.';
export const ERRO_EMAIL_VAZIO = 'Digite um e-mail.';
export const ERRO_EMAIL_FORMATO = 'Email deve seguir o formato: "fulano@gmail.com".';
export const ERRO_SENHA_VAZIO = 'Digite uma senha.';
export const ERRO_SENHA_TAMANHO = 'Senha deve ter ao menos 8 caracteres.';
export const ERRO_TELEFONE_FORMATO = 'Telefone deve seguir o formato: "(61) 99876-5432".';
export const ERRO_ACEITE_PRIVACIDADE = 'É necessário aceitar a Política de Privacidade para criar a conta.';

export function validarNomeUsuario(nome: string | undefined): string | null {
    if (nome === undefined || !nome.trim()) {
        return ERRO_NOME_VAZIO;
    }
    if (nome.trim().length < 4) {
        return ERRO_NOME_TAMANHO;
    }
    return null;
}

export function validarEmailUsuario(email: string | undefined): string | null {
    if (email === undefined || !email.trim()) {
        return ERRO_EMAIL_VAZIO;
    }
    if (!/^[a-z0-9.]+@[a-z0-9]+\.[a-z]+(\.([a-z]+))?$/i.test(email.valueOf())) {
        return ERRO_EMAIL_FORMATO;
    }
    return null;
}

export function validarSenhaUsuario(senha: string | undefined): string | null {
    if (senha === undefined || !senha.trim()) {
        return ERRO_SENHA_VAZIO;
    }
    if (senha.trim().length < 8) {
        return ERRO_SENHA_TAMANHO;
    }
    return null;
}

export function validarTelefoneUsuario(telefone: string | undefined | null): string | null {
    const valorTelefone = limpaCampoTelefoneUsuario(telefone)
    if (valorTelefone === null) {
        return null;
    }
    if (!/^\([1-9]{2}\)\s9?\d{4}-?\d{4}$/.test(valorTelefone)) {
        return ERRO_TELEFONE_FORMATO;
    }
    return null;
}

export function limpaCampoTelefoneUsuario(telefone: string | undefined | null): string | null {
    if (telefone === null || telefone === undefined || !telefone.trim()) {
        return null;
    }
    return telefone;
}

export function telefonesUsuarioIguais(telefone1: string | undefined | null, telefone2: string | undefined | null): boolean {
    return limpaCampoTelefoneUsuario(telefone1) === limpaCampoTelefoneUsuario(telefone2);
}