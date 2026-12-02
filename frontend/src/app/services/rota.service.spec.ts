import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { API_URL } from '../config/api.config';
import { Perfil, Usuario, UsuarioCreateRequest, UsuarioUpdateRequest } from '../models/usuario.model';
import { RotaService } from './rota.service';
import { Rota, RotaCreateRequest, RotaCreateResponse, RotaEndereco, Status } from '../models/rota.model';

describe('RotaService', () => {
    let rotaService: RotaService;
    let httpMock: HttpTestingController;

    let rotaEnderecoMock1: RotaEndereco;
    let rotaEnderecoMock2: RotaEndereco;
    let rotaMock: Rota;
    let rotaCreateMock: RotaCreateRequest;
    let rotaResponseMock: RotaCreateResponse;

    function criarMocks() {
        rotaEnderecoMock1 = {
            ordem_parada: 1,
            logradouro: 'logr',
            numero: 'numr',
            cidade: 'cida',
            estado: 'esta',
            cep: '99999999',
            pais: 'Brasil',
            latitude: 51.2312,
            longitude: -21.1231
        }

        rotaEnderecoMock2 = {
            ordem_parada: 2,
            logradouro: 'logr2',
            numero: 'numr2',
            cidade: 'cida2',
            estado: 'esta2',
            cep: '99999992',
            pais: 'Brasil2',
            latitude: 51.2314,
            longitude: -21.1234
        }

        rotaMock = {
            id: 1,
              data_execucao: '2026-20-12',
              status: Status.CONCLUIDA,
              criada_em: '2026-20-12',
              atualizada_em: '2026-20-12',
              origem: rotaEnderecoMock1,
              enderecos: [rotaEnderecoMock2]
        }

        rotaCreateMock = {
            id_origem: 1,
            ids_enderecos: [1, 2],
            data_execucao: '2026-20-11',
            hora_saida: '08.00.00',
        }

        rotaResponseMock = {
            mensagem: 'Rota criada',
            rota_id: 1,
            origem: {
                id_destino: 1,
                endereco: 'local',
                latitude: 52.2345,
                longitude: -51.1234
            },
            rota_otimizada: [
                {
                    ordem: 1,
                    id_destino: 1,
                    endereco: 'local',
                    latitude: 52.2345,
                    longitude: -51.1234,
                    janela_inicio: '08.00.00',
                    janela_fim: '08.00.00',
                    chegada_prevista: '08.00.00',
                    atendimento_previsto: '08.00.00',
                    saida_prevista: '08.00.00',
                    espera_min: 0
                }
            ],
            saida_origem_prevista: '08.00.00',
            retorno_previsto: '09.00.00',
            distancia_total_km: 10,
            tempo_estimado_min: 1000,
            tempo_deslocamento_min: 100,
            tempo_espera_min: 10,
            geometria: {
                type: 'LineString',
                coordinates: [[13, 12], [14, 15]]
            },
            geometria_aproximada: true,
            provedor_calculo: 'provedor'
        }

    }


    beforeEach(async () => {
        criarMocks();

        await TestBed.configureTestingModule({
        imports: [],
        providers: [
            RotaService,
            provideHttpClient(withInterceptorsFromDi()),
            provideHttpClientTesting()
        ]
        }).compileComponents();

        rotaService = TestBed.inject(RotaService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    it('deve criar o service RotaService', () => {
        expect(rotaService).toBeTruthy();
    });

    it('deve listar as rotas', () => {
        const rotas: Rota[] = [
            rotaMock
        ];
        let resposta: Rota[] | undefined;

        rotaService.listarRotas().subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/rotas`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(rotas);

        expect(resposta).toEqual(rotas);
    });

    it('deve obter uma rota', () => {
        let resposta: Rota | undefined;

        rotaService.obterRota(rotaMock.id).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/rotas/${rotaMock.id}`);
        expect(requisicao.request.method).toBe('GET');
        requisicao.flush(rotaMock);

        expect(resposta).toEqual(rotaMock);
    });

    it('deve cadastrar uma rota', () => {
        let resposta: RotaCreateResponse | undefined;

        rotaService.calcularRota(rotaCreateMock).subscribe((resultado) => {
            resposta = resultado;
        });

        const requisicao = httpMock.expectOne(`${API_URL}/calcular-rota`);
        expect(requisicao.request.method).toBe('POST');
        requisicao.flush(rotaResponseMock);

        expect(resposta).toEqual(rotaResponseMock);
    });
});