import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { Destino, DestinoCreateRequest, DestinoUpdateRequest, StatusValidacao } from '../models/destino.model';
import { DestinoService } from './destino.service';

describe('DestinoService', () => {
    let destinoService: DestinoService;
    let httpMock: HttpTestingController;

    let destinoMock: Destino;
    let destinoCreateMock: DestinoCreateRequest;
    let destinoUpdateMock: DestinoUpdateRequest;

    function criarMocks() {
        destinoMock = {
            id: 1,
            
            logradouro: 'logr',
            numero: 'numr',
            cidade: 'cida',
            estado: 'esta',
            cep: '99999999',
        
            validacao_status: StatusValidacao.VALIDADO,
            criado_em: '2026/12/01'
        }

        destinoCreateMock = {
            logradouro: 'logr',
            numero: 'numr',
            cidade: 'cida',
            estado: 'esta',
            cep: '99999999'
        }

        destinoUpdateMock = {
            logradouro: 'logr'
        }

    }


    beforeEach(async () => {
        criarMocks();

        await TestBed.configureTestingModule({
        imports: [],
        providers: [
            DestinoService,
            provideHttpClient(withInterceptorsFromDi()),
            provideHttpClientTesting()
        ]
        }).compileComponents();

        destinoService = TestBed.inject(DestinoService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    it('deve criar o service DestinoService', () => {
        expect(destinoService).toBeTruthy();
    });

    it('deve listar os destinos', () => {
        const destinos: Destino[] = [
            destinoMock
        ];
        let resposta: Destino[] | undefined;

        destinoService.listarDestinos().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/destinos`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(destinos);

        expect(resposta).toEqual(destinos);
    });

    it('deve cadastrar um destino', () => {
        let resposta: Destino | undefined;

        destinoService.cadastrarDestino(destinoCreateMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/destinos`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(destinoMock);

        expect(resposta).toEqual(destinoMock);
    });

    it('deve atualizar um destino', () => {
        let resposta: Destino | undefined;

        destinoService.atualizarDestino(destinoMock.id, destinoUpdateMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/destinos/${destinoMock.id}`);
        expect(requisicao.request.method).toBe('PUT');
        requisicao.flush(destinoMock);

        expect(resposta).toEqual(destinoMock);
    });

    it('deve excluir um destino', () => {
        let resposta: HttpResponse<any> | undefined;

        destinoService.deletarDestino(destinoMock.id).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/destinos/${destinoMock.id}`);
        expect(requisicao.request.method).toBe('DELETE');
        requisicao.flush(null, {
            status: 204,
            statusText: 'No Content'
        });

        expect(resposta?.status).toBe(204);
        expect(resposta?.body).toBeNull();
    });
});