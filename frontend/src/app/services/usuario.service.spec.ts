import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { Perfil, Usuario, UsuarioCreateRequest, UsuarioUpdateRequest } from '../models/usuario.model';
import { UsuarioService } from './usuario.service';

describe('UsuarioService', () => {
    let usuarioService: UsuarioService;
    let httpMock: HttpTestingController;

    let usuarioMock: Usuario;
    let usuarioCreateMock: UsuarioCreateRequest;
    let usuarioUpdateMock: UsuarioUpdateRequest;

    function criarMocks() {
        usuarioMock = {
            id: 1,
            nome: 'Ana Silva',
            email: 'ana@example.com',
            telefone: null,
            ativo: true,
            perfil: Perfil.USUARIO,
            criado_em: new Date('2026-01-01')
        }

        usuarioCreateMock = {
            nome: 'Ana Silva',
            email: 'ana@example.com',
            senha: '12341234',
            telefone: null
        }

        usuarioUpdateMock = {
            nome: 'Ana Silvas'
        }

    }


    beforeEach(async () => {
        criarMocks();

        await TestBed.configureTestingModule({
        imports: [],
        providers: [
            UsuarioService,
            provideHttpClient(withInterceptorsFromDi()),
            provideHttpClientTesting()
        ]
        }).compileComponents();

        usuarioService = TestBed.inject(UsuarioService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    it('deve criar o service UsuarioService', () => {
        expect(usuarioService).toBeTruthy();
    });

    it('deve listar os usuarios', () => {
        const usuarios: Usuario[] = [
            usuarioMock
        ];
        let resposta: Usuario[] | undefined;

        usuarioService.listarUsuarios().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/usuarios`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(usuarios);

        expect(resposta).toEqual(usuarios);
    });

    it('deve obter um usuario', () => {
        let resposta: Usuario | undefined;

        usuarioService.obterUsuario(usuarioMock.id).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/usuarios/${usuarioMock.id}`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(usuarioMock);

        expect(resposta).toEqual(usuarioMock);
    });

    it('deve cadastrar um usuario', () => {
        let resposta: Usuario | undefined;

        usuarioService.cadastrarUsuario(usuarioCreateMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/usuarios`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(usuarioMock);

        expect(resposta).toEqual(usuarioMock);
    });

    it('deve atualizar um usuario', () => {
        let resposta: Usuario | undefined;

        usuarioService.atualizarUsuario(usuarioMock.id, usuarioUpdateMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/usuarios/${usuarioMock.id}`);
        expect(requisicao.request.method).toBe('PUT');
        requisicao.flush(usuarioMock);

        expect(resposta).toEqual(usuarioMock);
    });

    it('deve excluir um usuario', () => {
        let resposta: HttpResponse<any> | undefined;

        usuarioService.excluirUsuario(usuarioMock.id).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/usuarios/${usuarioMock.id}`);
        expect(requisicao.request.method).toBe('DELETE');
        requisicao.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(resposta?.status).toBe(204);
        expect(resposta?.body).toBeNull();
    });
});