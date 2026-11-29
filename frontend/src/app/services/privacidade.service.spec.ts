import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { Perfil, Usuario, UsuarioCreateRequest } from '../models/usuario.model';
import { LoginInput, LoginResponse } from '../models/autorizacao.model';
import { PoliticaPrivacidade, PrivacidadeService } from './privacidade.service';

describe('PrivacidadeService', () => {
    let privacidadeService: PrivacidadeService;
    let httpMock: HttpTestingController;

    let politicaMock: PoliticaPrivacidade;
    let dadosExportadosMock: Blob;
    
    function criarMocks() {
        politicaMock = {
            versao: '1'
        }

        dadosExportadosMock = new Blob();
    }


    beforeEach(async () => {
        criarMocks();

        await TestBed.configureTestingModule({
        imports: [],
        providers: [
            PrivacidadeService,
            provideHttpClient(withInterceptorsFromDi()),
            provideHttpClientTesting()
        ]
        }).compileComponents();

        privacidadeService = TestBed.inject(PrivacidadeService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    it('deve criar o service PrivacidadeService', () => {
        expect(privacidadeService).toBeTruthy();
    });

    it('deve obter politica', () => {
        let resposta: PoliticaPrivacidade | undefined;

        privacidadeService.obterPolitica().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/privacidade/politica`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(politicaMock);

        expect(resposta).toEqual(politicaMock);
    });

    it('deve exportar dados', () => {
        let resposta: Blob | undefined;

        privacidadeService.exportarMeusDados().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/meus-dados`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(dadosExportadosMock);
    });

    it('deve deletar dados conta', () => {
        let resposta: HttpResponse<any> | undefined;

        privacidadeService.excluirMinhaConta('senha123').subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/meus-dados`);
        expect(requisicao.request.method).toBe('DELETE');
        expect(requisicao.request.body).toEqual({senha: 'senha123'});
        requisicao.flush(null, {
            status: 200,
            statusText: 'No Content'
        });

        expect(resposta?.status).toBe(200);
        expect(resposta?.body).toBeNull();
    });
});