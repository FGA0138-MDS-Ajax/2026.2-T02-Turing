export interface UsuarioCreateRequest{
    nome: string;
    email: string;
    senha: string;
    telefone?: string | null;
    // LGPD (C08.1): obrigatorio no cadastro publico de motoristas.
    aceite_privacidade?: boolean;
}

export interface UsuarioUpdateRequest{
    nome?: string;
    email?: string;
    telefone?: string | null;
    senha?: string;
    ativo?: boolean;
    perfil?: Perfil;
}

export interface Usuario{
    id: number;
    nome: string;
    email: string;
    telefone?: string | null;
    ativo: boolean;
    perfil: Perfil;
    criado_em: Date;
    anonimizado?: boolean;
}

export enum Perfil {
    ADM = 'ADM',
    USUARIO = 'USUARIO',
}