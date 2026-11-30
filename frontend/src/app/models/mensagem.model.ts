export interface Mensagem {
    tipo: TipoMensagem;
    texto: string;
}

export enum TipoMensagem{
    ERRO = 'erro',
    SUCESSO = 'sucesso'
}

export const ERRO_LISTAR_DEFAULT: string = 'Não foi possível carregar os usuários. Tente novamente mais tarde.'
export const ERRO_CADASTRO_DEFAULT: string = 'Não foi possível cadastrar o usuário. Tente novamente mais tarde.';
export const ERRO_EDICAO_DEFAULT: string = 'Não foi possível atualizar o usuário. Tente novamente mais tarde.';
export const ERRO_DESATIVAR_DEFAULT: string = 'Não foi possível desativar o usuário. Tente novamente mais tarde.';
export const ERRO_REATIVAR_DEFAULT: string = 'Não foi possível reativar o usuário. Tente novamente mais tarde.';
export const ERRO_EDICAO_SENHA_DEFAULT: string = 'Não foi possível alterar senha. Tente novamente mais tarde.';
export const ERRO_LOGIN_DEFAULT: string = 'Não foi possível fazer login. Tente novamente mais tarde.';
export const ERRO_LOGOUT_DEFAULT: string = 'Não foi possível fazer logout. Tente novamente mais tarde.';
export const ERRO_EXPORTAR_DADOS_DEFAULT: string = 'Não foi possível exportar seus dados. Tente novamente mais tarde.';
export const ERRO_EXCLUIR_CONTA_DEFAULT: string = 'Não foi possível excluir sua conta. Tente novamente mais tarde.';
export const ERRO_ESQUECI_SENHA_DEFAULT: string = 'Não foi possível enviar o link agora. Tente novamente mais tarde.';
export const ERRO_REDEFINIR_SENHA_DEFAULT: string = 'Não foi possível redefinir sua senha. Tente novamente mais tarde.';