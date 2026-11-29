
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';

import { HomeComponent } from './home.component';
import { ERRO_LOGOUT_DEFAULT, Mensagem, TipoMensagem } from '../../models/mensagem.model';
import { AutenticacaoService } from '../../services/autenticacao.service';
import { of, throwError } from 'rxjs';
import { ERRO_CONEXAO_API } from '../../shared/erro.util';

describe('HomeComponent', () => {
    let component: HomeComponent;
    let fixture: ComponentFixture<HomeComponent>;

    let autenticacaoServiceMock: jasmine.SpyObj<AutenticacaoService>;

    const ERRO_GENERICO: string = 'Erro';
    
    const MENSAGEM_ERRO_GENERICO: Mensagem = {
        tipo: TipoMensagem.ERRO,
        texto: ERRO_GENERICO
    }

    describe('FluxoLogadoAdm', () => {

        beforeEach(async () => {
            sessionStorage.clear();
            autenticacaoServiceMock = jasmine.createSpyObj<AutenticacaoService>(
                'AutenticacaoService',
                ['logout', 'removerSessionLogin']
            );
    
            autenticacaoServiceMock.logout.and.returnValue(of(
                {
                    status: 204
                } as HttpResponse<any>
            ));
            autenticacaoServiceMock.removerSessionLogin.and.callFake(() => {
                sessionStorage.removeItem('BearerToken');
                sessionStorage.removeItem('TipoUsuario');
            });
    
            await TestBed.configureTestingModule({
            imports: [HomeComponent],
            providers: [
                {
                    provide: AutenticacaoService,
                    useValue: autenticacaoServiceMock
                }
            ]
            }).overrideComponent(HomeComponent, {
                set: { template: '' }
            }).compileComponents();

            sessionStorage.setItem('BearerToken', 'bearer token_autorizacao');
            sessionStorage.setItem('TipoUsuario', 'ADM');
    
            fixture = TestBed.createComponent(HomeComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();
        });
    
        it('deve criar o componente Home', () => {
            expect(component).toBeTruthy();
        });

        it('deve obter tipoUsuario e checar bearer', () => {
            expect(component.bearer).toBeTrue();
            expect(component.tipoUsuario).toEqual('ADM');
        })

        it('deve deslogar,remover token de sessao e checar usuario', () => {
            spyOn(component, 'checarUsuario').and.callThrough();

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalled();
            expect(sessionStorage.getItem('BearerToken')).toBeNull();
            expect(sessionStorage.getItem('TipoUsuario')).toBeNull();
            expect(component.checarUsuario).toHaveBeenCalled();
            expect(component.bearer).toBeFalse();
            expect(component.tipoUsuario).toEqual('');
        })

        it('nao deve fazer logout do usuario se o sistema estiver tentando fazer logout', () => {
            spyOn(component, 'checarUsuario').and.callThrough();

            component.deslogando = true;
            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalledTimes(0);
            expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalledTimes(0);
            expect(sessionStorage.getItem('BearerToken')).toEqual('bearer token_autorizacao');
            expect(sessionStorage.getItem('TipoUsuario')).toEqual('ADM');
            expect(component.checarUsuario).toHaveBeenCalledTimes(0);
        })

        it('deve alterar mensagem quando service retornar erro', () => {
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({
                    error: { detail: ERRO_GENERICO }
                }))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
        })

        it('deve alterar mensagem para default quando service retornar erro sem texto', () => {
            const mensagem: Mensagem = {
                tipo: TipoMensagem.ERRO,
                texto: ERRO_LOGOUT_DEFAULT
            }
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({}))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(mensagem);
        })

        it('deve alterar mensagem quando houver erro de conexao', () => {
            const mensagem: Mensagem = {
                tipo: TipoMensagem.ERRO,
                texto: ERRO_CONEXAO_API
            }
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({
                    status: 0
                }))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(mensagem);
        })
    })

    describe('FluxoLogadoUsuario', () => {

        beforeEach(async () => {
            sessionStorage.clear();
            autenticacaoServiceMock = jasmine.createSpyObj<AutenticacaoService>(
                'AutenticacaoService',
                ['logout', 'removerSessionLogin']
            );
    
            autenticacaoServiceMock.logout.and.returnValue(of(
                {
                    status: 204
                } as HttpResponse<any>
            ));
            autenticacaoServiceMock.removerSessionLogin.and.callFake(() => {
                sessionStorage.removeItem('BearerToken');
                sessionStorage.removeItem('TipoUsuario');
            });
    
            await TestBed.configureTestingModule({
            imports: [HomeComponent],
            providers: [
                {
                    provide: AutenticacaoService,
                    useValue: autenticacaoServiceMock
                }
            ]
            }).overrideComponent(HomeComponent, {
                set: { template: '' }
            }).compileComponents();

            sessionStorage.setItem('BearerToken', 'bearer token_autorizacao');
            sessionStorage.setItem('TipoUsuario', 'USUARIO');
    
            fixture = TestBed.createComponent(HomeComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();
        });
    
        it('deve criar o componente Home', () => {
            expect(component).toBeTruthy();
        });

        it('deve obter tipoUsuario e checar bearer', () => {
            expect(component.bearer).toBeTrue();
            expect(component.tipoUsuario).toEqual('USUARIO');
        })

        it('deve deslogar,remover token de sessao e checar usuario', () => {
            spyOn(component, 'checarUsuario').and.callThrough();

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalled();
            expect(sessionStorage.getItem('BearerToken')).toBeNull();
            expect(sessionStorage.getItem('TipoUsuario')).toBeNull();
            expect(component.checarUsuario).toHaveBeenCalled();
            expect(component.bearer).toBeFalse();
            expect(component.tipoUsuario).toEqual('');
        })

        it('nao deve fazer logout do usuario se o sistema estiver tentando fazer logout', () => {
            spyOn(component, 'checarUsuario').and.callThrough();

            component.deslogando = true;
            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalledTimes(0);
            expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalledTimes(0);
            expect(sessionStorage.getItem('BearerToken')).toEqual('bearer token_autorizacao');
            expect(sessionStorage.getItem('TipoUsuario')).toEqual('USUARIO');
            expect(component.checarUsuario).toHaveBeenCalledTimes(0);
        })

        it('deve alterar mensagem quando service retornar erro', () => {
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({
                    error: { detail: ERRO_GENERICO }
                }))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
        })

        it('deve alterar mensagem para default quando service retornar erro sem texto', () => {
            const mensagem: Mensagem = {
                tipo: TipoMensagem.ERRO,
                texto: ERRO_LOGOUT_DEFAULT
            }
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({}))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(mensagem);
        })

        it('deve alterar mensagem quando houver erro de conexao', () => {
            const mensagem: Mensagem = {
                tipo: TipoMensagem.ERRO,
                texto: ERRO_CONEXAO_API
            }
            autenticacaoServiceMock.logout.and.returnValue(
                throwError(() => ({
                    status: 0
                }))
            )

            component.deslogar();

            expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
            expect(component.mensagem).toEqual(mensagem);
        })
    })
});