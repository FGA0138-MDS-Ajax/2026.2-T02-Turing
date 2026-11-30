import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { Perfil, Usuario, UsuarioCreateRequest } from '../models/usuario.model';
import { AutenticacaoService } from './autenticacao.service';
import { LoginInput, LoginResponse } from '../models/autorizacao.model';

describe('AutenticacaoService', () => {
    let autenticacaoService: AutenticacaoService;
    let httpMock: HttpTestingController;

    let usuarioMock: Usuario;
    let loginFormMock: LoginInput;
    let loginResponseMock: LoginResponse;
    let cadastroFormMock: UsuarioCreateRequest;

    function criarMocks() {
        usuarioMock = {
            id: 1,
            nome: 'Usuario',
            email: 'email@gmail.com',
            ativo: true,
            criado_em: new Date('2026-11-01'),
            perfil: Perfil.USUARIO,
            telefone: '(61) 99876-5432'
        }

        loginFormMock = {
            email: 'email@gmail.com',
            senha: '12341234'
        };

        loginResponseMock = {
            token: 'token_autenticacao',
            tipo: 'bearer',
            expira_em: '2026-12-01 00:00:00',
            usuario: usuarioMock
        }

        cadastroFormMock = {
            nome: 'Usuario',
            email: 'email@gmail.com',
            senha: '12341234',
            telefone: '(61) 99876-5432',
            aceite_privacidade: true
        };
    }


    beforeEach(async () => {
        criarMocks();

        await TestBed.configureTestingModule({
        imports: [],
        providers: [
            AutenticacaoService,
            provideHttpClient(withInterceptorsFromDi()),
            provideHttpClientTesting()
        ]
        }).compileComponents();

        autenticacaoService = TestBed.inject(AutenticacaoService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    it('deve criar o service AutenticacaoService', () => {
        expect(autenticacaoService).toBeTruthy();
    });

    it('deve fazer login', () => {
        let resposta: LoginResponse | undefined;

        autenticacaoService.login(loginFormMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/login`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(loginResponseMock);

        expect(resposta).toEqual(loginResponseMock);
    });

    it('deve fazer logout', () => {
        let resposta: HttpResponse<any> | undefined;

        autenticacaoService.logout().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/logout`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(resposta?.status).toBe(204);
        expect(resposta?.body).toBeNull();
    });

    it('deve cadastrar um usuario motorista', () => {
        let resposta: Usuario | undefined;

        autenticacaoService.cadastrarMotorista(cadastroFormMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/cadastro`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(usuarioMock);

        expect(resposta).toEqual(usuarioMock);
    });

    it('deve pedir o link de redefinicao de senha', () => {
        let resposta: { detail: string } | undefined;

        autenticacaoService.solicitarRedefinicaoSenha('email@gmail.com').subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/esqueci-senha`);
        expect(requisicao.request.method).toBe('POST');
        expect(requisicao.request.body).toEqual({ email: 'email@gmail.com' });
        requisicao.flush({ detail: 'Link enviado' }, { status: 202, statusText: 'Accepted' });

        expect(resposta).toEqual({ detail: 'Link enviado' });
    });

    it('deve validar o link de redefinicao', () => {
        let resposta: { valido: boolean } | undefined;

        autenticacaoService.validarLinkRedefinicao('token-123').subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/redefinir-senha/validar`);
        expect(requisicao.request.method).toBe('POST');
        expect(requisicao.request.body).toEqual({ token: 'token-123' });
        requisicao.flush({ valido: true });

        expect(resposta).toEqual({ valido: true });
    });

    it('deve redefinir a senha', () => {
        let resposta: HttpResponse<any> | undefined;

        autenticacaoService.redefinirSenha('token-123', 'NovaSenha123').subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/auth/redefinir-senha`);
        expect(requisicao.request.method).toBe('POST');
        expect(requisicao.request.body).toEqual({ token: 'token-123', nova_senha: 'NovaSenha123' });
        requisicao.flush(null, { status: 204, statusText: 'No Content' });

        expect(resposta?.status).toBe(204);
    });

    it('deve remover token de sessao', () => {
        sessionStorage.setItem('BearerToken', 'bearer token_autenticacao');
        sessionStorage.setItem('TipoUsuario', 'USUARIO');
        let resposta: Usuario | undefined;

        autenticacaoService.removerSessionLogin();

        expect(sessionStorage.getItem('BearerToken')).toBeNull();
        expect(sessionStorage.getItem('TipoUsuario')).toBeNull();
    });
});