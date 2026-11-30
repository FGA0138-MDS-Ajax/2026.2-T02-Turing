
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';

import { AutenticacaoComponent } from './autenticacao.component';
import { LoginInput, LoginResponse } from '../../models/autorizacao.model';
import { Perfil, Usuario, UsuarioCreateRequest } from '../../models/usuario.model';
import { AutenticacaoService } from '../../services/autenticacao.service';
import { of, throwError } from 'rxjs';
import { ERRO_CADASTRO_DEFAULT, ERRO_ESQUECI_SENHA_DEFAULT, ERRO_LOGIN_DEFAULT, ERRO_LOGOUT_DEFAULT, Mensagem, TipoMensagem } from '../../models/mensagem.model';
import { ERRO_ACEITE_PRIVACIDADE, ERRO_EMAIL_FORMATO, ERRO_EMAIL_VAZIO, ERRO_NOME_TAMANHO, ERRO_NOME_VAZIO, ERRO_SENHA_TAMANHO, ERRO_SENHA_VAZIO, ERRO_TELEFONE_FORMATO } from '../../shared/validacaoUsuario.util';
import { ERRO_CONEXAO_API } from '../../shared/erro.util';

describe('AutenticacaoComponent', () => {
    let component: AutenticacaoComponent;
    let fixture: ComponentFixture<AutenticacaoComponent>;
    let router: Router;

    let autenticacaoServiceMock: jasmine.SpyObj<AutenticacaoService>;
    let usuarioMock: Usuario;
    let loginFormMock: LoginInput;
    let loginResponseUsuarioMock: LoginResponse;
    let loginResponseAdmMock: LoginResponse;
    let cadastroFormMock: UsuarioCreateRequest;

    const ERRO_GENERICO: string = 'Erro';
    
    const MENSAGEM_ERRO_GENERICO: Mensagem = {
        tipo: TipoMensagem.ERRO,
        texto: ERRO_GENERICO
    }

    function criarMocks(): void {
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

        loginResponseUsuarioMock = {
            token: 'token_autenticacao',
            tipo: 'bearer',
            expira_em: '2026-12-01 00:00:00',
            usuario: usuarioMock
        }

        loginResponseAdmMock = {
            token: 'token_autenticacao',
            tipo: 'bearer',
            expira_em: '2026-12-01 00:00:00',
            usuario: {
                id: 1,
                nome: 'Admin',
                email: 'email@gmail.com',
                ativo: true,
                criado_em: new Date('2026-11-01'),
                perfil: Perfil.ADM,
                telefone: '(61) 99876-5432'
            }
        }

        cadastroFormMock = {
            nome: 'Usuario',
            email: 'email@gmail.com',
            senha: '12341234',
            telefone: '(61) 99876-5432',
            aceite_privacidade: true
        };
    }

    describe('FluxoNormal', () => {

        beforeEach(async () => {
            sessionStorage.clear();
            criarMocks();
            autenticacaoServiceMock = jasmine.createSpyObj<AutenticacaoService>(
                'AutenticacaoService',
                ['login', 'cadastrarMotorista', 'solicitarRedefinicaoSenha']
            );
    
            await TestBed.configureTestingModule({
            imports: [AutenticacaoComponent],
            providers: [
                {
                    provide: AutenticacaoService,
                    useValue: autenticacaoServiceMock
                },
                provideRouter([])
            ]
            }).overrideComponent(AutenticacaoComponent, {
                set: { template: '' }
            }).compileComponents();
    
            fixture = TestBed.createComponent(
                AutenticacaoComponent
            );
            component = fixture.componentInstance;
            router = TestBed.inject(Router);
            fixture.detectChanges();
        });
    
        it('deve criar o componente de autenticacao', () => {
            expect(component).toBeTruthy();
        });
    
        it('deve limpar dados ao trocar de aba', () => {
            component.mensagem = MENSAGEM_ERRO_GENERICO;
     
            component.formLogin = loginFormMock;
            component.errosFormLogin = {
                email: ERRO_GENERICO,
                senha: ERRO_GENERICO
            };
            component.tentouLogar = true;
            component.logando = true;
     
            component.formCadastro = cadastroFormMock;
            component.errosFormCadastro = {
                nome: ERRO_GENERICO,
                email: ERRO_GENERICO,
                senha: ERRO_GENERICO,
                telefone: ERRO_GENERICO
            };
            component.tentouCadastrar = true;
            component.cadastrando = true;
    
            spyOn(component, 'selecionarAba').and.callThrough();
            component.selecionarAba('login-usuario', null);
    
            expect(component.mensagem).toBeNull();
            expect(component.formLogin).toEqual({} as LoginInput);
            expect(component.errosFormLogin).toEqual({});
            expect(component.tentouLogar).toBeFalse();
            expect(component.logando).toBeFalse();
            expect(component.formCadastro).toEqual({} as UsuarioCreateRequest);
            expect(component.errosFormCadastro).toEqual({});
            expect(component.tentouCadastrar).toBeFalse();
            expect(component.cadastrando).toBeFalse();
        })
    
        describe('Login', () => {
            beforeEach(() => {
                component.formLogin = loginFormMock;
            })
            
            it('deve fazer login de usuario e navegar para tela de motorista', () => {
                spyOn(router, 'navigate');
                autenticacaoServiceMock.login.and.returnValue(of(loginResponseUsuarioMock));
    
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledWith(
                    loginFormMock
                );
                expect(sessionStorage.getItem('BearerToken')).toEqual(
                    'bearer token_autenticacao'
                );
                expect(sessionStorage.getItem('TipoUsuario')).toEqual(
                    Perfil.USUARIO
                );
                expect(router.navigate).toHaveBeenCalledWith(['painel-motorista']);
            })
    
            it('deve fazer login de ADM e navegar para tela de ADM', () => {
                spyOn(router, 'navigate');
                autenticacaoServiceMock.login.and.returnValue(of(loginResponseAdmMock));
    
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledWith(
                    loginFormMock
                );
                expect(sessionStorage.getItem('BearerToken')).toEqual(
                    'bearer token_autenticacao'
                );
                expect(sessionStorage.getItem('TipoUsuario')).toEqual(
                    Perfil.ADM
                );
                expect(router.navigate).toHaveBeenCalledWith(['painel-adm']);
            })
    
            it('nao deve tentar fazer login se o sistema estiver tentando logar', () => {
                spyOn(router, 'navigate');
                autenticacaoServiceMock.login.and.returnValue(of(loginResponseAdmMock));
                
                component.logando = true;
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledTimes(0);
                expect(sessionStorage.getItem('BearerToken')).toBeNull();
                expect(sessionStorage.getItem('TipoUsuario')).toBeNull();
                expect(router.navigate).toHaveBeenCalledTimes(0);
            })
    
            it('deve trazer erro quando fomulario de login estiver vazio', () => {
                component.formLogin = {} as LoginInput;
    
                component.logarUsuario();
    
                expect(component.errosFormLogin).toEqual({
                    email: ERRO_EMAIL_VAZIO,
                    senha: ERRO_SENHA_VAZIO
                });
                expect(autenticacaoServiceMock.login).toHaveBeenCalledTimes(0);
            })
    
            it('deve trazer erro quando email estiver errado', () => {
                component.formLogin.email = 'emal@'
    
                component.logarUsuario();
    
                expect(component.errosFormLogin).toEqual({
                    email: ERRO_EMAIL_FORMATO
                });
                expect(autenticacaoServiceMock.login).toHaveBeenCalledTimes(0);
            })
    
            it('deve trazer erro quando senha for menor que 8 caracteres', () => {
                component.formLogin.senha = 'aaa';
    
                component.logarUsuario();
    
                expect(component.errosFormLogin).toEqual({
                    senha: ERRO_SENHA_TAMANHO
                });
                expect(autenticacaoServiceMock.login).toHaveBeenCalledTimes(0);
            })
    
            it('deve validar login se tiver tentado logar', () => {
                component.tentouLogar = true;
                component.errosFormLogin = {
                    email: ERRO_GENERICO
                }
    
                component.revalidarLogin();
    
                expect(component.errosFormLogin).toEqual({});
            })
    
            it('nao deve validar login se ainda nao tiver tentado logar', () => {
                component.errosFormLogin = {
                    email: ERRO_GENERICO
                }
    
                component.revalidarLogin();
    
                expect(component.errosFormLogin).toEqual({
                    email: ERRO_GENERICO
                });
            })
    
            it('deve alterar mensagem quando service retornar erro', () => {
                autenticacaoServiceMock.login.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                )
    
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledWith(
                    loginFormMock
                );
                expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
            })
    
            it('deve alterar mensagem para default quando service retornar erro sem texto', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_LOGIN_DEFAULT
                }
                autenticacaoServiceMock.login.and.returnValue(
                    throwError(() => ({}))
                )
    
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledWith(
                    loginFormMock
                );
                expect(component.mensagem).toEqual(mensagem);
            })
    
            it('deve alterar mensagem quando houver erro de conexao', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CONEXAO_API
                }
                autenticacaoServiceMock.login.and.returnValue(
                    throwError(() => ({
                        status: 0
                    }))
                )
    
                component.logarUsuario();
    
                expect(autenticacaoServiceMock.login).toHaveBeenCalledWith(
                    loginFormMock
                );
                expect(component.mensagem).toEqual(mensagem);
            })
        })

        describe('Esqueci minha senha', () => {
            beforeEach(() => {
                component.selecionarAba('esqueci-senha', null);
            });

            it('deve abrir a aba de esqueci minha senha limpa', () => {
                expect(component.abaAtiva).toBe('esqueci-senha');
                expect(component.emailEsqueci).toBe('');
                expect(component.linkEnviado).toBeFalse();
            });

            it('deve exigir um e-mail valido antes de enviar', () => {
                component.emailEsqueci = 'emal@';

                component.solicitarRedefinicaoSenha();

                expect(component.erroEmailEsqueci).toBe(ERRO_EMAIL_FORMATO);
                expect(autenticacaoServiceMock.solicitarRedefinicaoSenha).not.toHaveBeenCalled();
            });

            it('deve exigir o e-mail preenchido', () => {
                component.solicitarRedefinicaoSenha();

                expect(component.erroEmailEsqueci).toBe(ERRO_EMAIL_VAZIO);
                expect(autenticacaoServiceMock.solicitarRedefinicaoSenha).not.toHaveBeenCalled();
            });

            it('deve enviar o link e mostrar a confirmacao', () => {
                autenticacaoServiceMock.solicitarRedefinicaoSenha.and.returnValue(of({ detail: 'ok' }));
                component.emailEsqueci = ' email@gmail.com ';

                component.solicitarRedefinicaoSenha();

                expect(autenticacaoServiceMock.solicitarRedefinicaoSenha).toHaveBeenCalledWith('email@gmail.com');
                expect(component.linkEnviado).toBeTrue();
                expect(component.enviandoLink).toBeFalse();
                expect(component.erroEmailEsqueci).toBeNull();
            });

            it('nao deve enviar duas vezes ao mesmo tempo', () => {
                component.emailEsqueci = 'email@gmail.com';
                component.enviandoLink = true;

                component.solicitarRedefinicaoSenha();

                expect(autenticacaoServiceMock.solicitarRedefinicaoSenha).not.toHaveBeenCalled();
            });

            it('deve mostrar erro quando a API falhar', () => {
                autenticacaoServiceMock.solicitarRedefinicaoSenha.and.returnValue(
                    throwError(() => ({ status: 500 }))
                );
                component.emailEsqueci = 'email@gmail.com';

                component.solicitarRedefinicaoSenha();

                expect(component.mensagem).toEqual({
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_ESQUECI_SENHA_DEFAULT
                });
                expect(component.linkEnviado).toBeFalse();
                expect(component.enviandoLink).toBeFalse();
            });

            it('deve limpar o estado ao voltar para o login', () => {
                component.emailEsqueci = 'email@gmail.com';
                component.linkEnviado = true;

                component.selecionarAba('login-usuario', null);

                expect(component.emailEsqueci).toBe('');
                expect(component.linkEnviado).toBeFalse();
            });
        });

        describe('Cadastro', () => {
            beforeEach(() => {
                component.formCadastro = cadastroFormMock;
                autenticacaoServiceMock.cadastrarMotorista.and.returnValue(of(usuarioMock));
            })
            
            it('deve fazer cadastro de usuario e navegar para a aba de login com mensagem de sucesso', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Usuário Usuario cadastrado com sucesso. Faça login para continuar.'
                }
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith(
                    cadastroFormMock
                );
                expect(component.selecionarAba).toHaveBeenCalledWith('login-usuario', mensagem);
            })

            it('deve cadastrar com telefone vazio', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Usuário Usuario cadastrado com sucesso. Faça login para continuar.'
                }
                spyOn(component, 'selecionarAba').and.callThrough();

                component.formCadastro = {
                    nome: cadastroFormMock.nome,
                    email: cadastroFormMock.email,
                    senha: cadastroFormMock.senha,
                    aceite_privacidade: true
                }
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith({
                    nome: cadastroFormMock.nome,
                    email: cadastroFormMock.email,
                    senha: cadastroFormMock.senha,
                    aceite_privacidade: true
                });
                expect(component.selecionarAba).toHaveBeenCalledWith('login-usuario', mensagem);
            })

            it('deve considerar telefone com string vazia como vazio', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Usuário Usuario cadastrado com sucesso. Faça login para continuar.'
                }
                spyOn(component, 'selecionarAba').and.callThrough();

                component.formCadastro.telefone = '';
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith({
                    nome: cadastroFormMock.nome,
                    email: cadastroFormMock.email,
                    senha: cadastroFormMock.senha,
                    aceite_privacidade: true
                });
                expect(component.selecionarAba).toHaveBeenCalledWith('login-usuario', mensagem);
            })
    
            it('nao deve tentar fazer cadastro se o sistema estiver tentando cadastrar', () => {
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.cadastrando = true;
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toBeNull();
            })
    
            it('deve trazer erro quando fomulario de cadastro estiver vazio', () => {
                component.formCadastro = {} as UsuarioCreateRequest;
    
                component.cadastrarUsuario();
    
                expect(component.errosFormCadastro).toEqual({
                    nome: ERRO_NOME_VAZIO,
                    email: ERRO_EMAIL_VAZIO,
                    senha: ERRO_SENHA_VAZIO,
                    aceite_privacidade: ERRO_ACEITE_PRIVACIDADE
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })

            it('deve trazer erro quando nome for menor que 4 caracteres', () => {
                component.formCadastro.nome = 'ela'
    
                component.cadastrarUsuario();
    
                expect(component.errosFormCadastro).toEqual({
                    nome: ERRO_NOME_TAMANHO
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })
    
            it('deve trazer erro quando email estiver errado', () => {
                component.formCadastro.email = 'emal@'
    
                component.cadastrarUsuario();
    
                expect(component.errosFormCadastro).toEqual({
                    email: ERRO_EMAIL_FORMATO
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })
    
            it('deve trazer erro quando senha for menor que 8 caracteres', () => {
                component.formCadastro.senha = 'aaa';
    
                component.cadastrarUsuario();
    
                expect(component.errosFormCadastro).toEqual({
                    senha: ERRO_SENHA_TAMANHO
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })

            it('deve trazer erro quando telefone estiver errado', () => {
                component.formCadastro.telefone = '123123';
    
                component.cadastrarUsuario();
    
                expect(component.errosFormCadastro).toEqual({
                    telefone: ERRO_TELEFONE_FORMATO
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })

            it('deve trazer erro quando a politica de privacidade nao for aceita (LGPD)', () => {
                component.formCadastro.aceite_privacidade = false;

                component.cadastrarUsuario();

                expect(component.errosFormCadastro).toEqual({
                    aceite_privacidade: ERRO_ACEITE_PRIVACIDADE
                });
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledTimes(0);
            })
    
            it('deve validar cadastro se tiver tentado cadastrar', () => {
                component.tentouCadastrar = true;
                component.errosFormCadastro = {
                    email: ERRO_GENERICO
                }
    
                component.revalidarCadastro();
    
                expect(component.errosFormCadastro).toEqual({});
            })
    
            it('nao deve validar cadastro se ainda nao tiver tentado cadastrar', () => {
                component.errosFormCadastro = {
                    email: ERRO_GENERICO
                }
    
                component.revalidarCadastro();
    
                expect(component.errosFormCadastro).toEqual({
                    email: ERRO_GENERICO
                });
            })
    
            it('deve alterar mensagem quando service retornar erro', () => {
                autenticacaoServiceMock.cadastrarMotorista.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                )
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith(
                    cadastroFormMock
                );
                expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
            })
    
            it('deve alterar mensagem para default quando service retornar erro sem texto', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CADASTRO_DEFAULT
                }
                autenticacaoServiceMock.cadastrarMotorista.and.returnValue(
                    throwError(() => ({}))
                )
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith(
                    cadastroFormMock
                );
                expect(component.mensagem).toEqual(mensagem);
            })
    
            it('deve alterar mensagem quando houver erro de conexao', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CONEXAO_API
                }
                autenticacaoServiceMock.cadastrarMotorista.and.returnValue(
                    throwError(() => ({
                        status: 0
                    }))
                )
    
                component.cadastrarUsuario();
    
                expect(autenticacaoServiceMock.cadastrarMotorista).toHaveBeenCalledWith(
                    cadastroFormMock
                );
                expect(component.mensagem).toEqual(mensagem);
            })
        })
    })

    describe('FluxoJaLogado', () => {
        
        beforeEach(async () => {
            sessionStorage.clear();
            criarMocks();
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
            imports: [AutenticacaoComponent],
            providers: [
                {
                    provide: AutenticacaoService,
                    useValue: autenticacaoServiceMock
                },
                provideRouter([])
            ]
            }).overrideComponent(AutenticacaoComponent, {
                set: { template: '' }
            }).compileComponents();

            sessionStorage.setItem('BearerToken', 'bearer token_autorizacao');
            sessionStorage.setItem('TipoUsuario', 'USUARIO');
    
            fixture = TestBed.createComponent(
                AutenticacaoComponent
            );
            component = fixture.componentInstance;
            router = TestBed.inject(Router);
            fixture.detectChanges();
        });
    
        it('deve criar o componente de autenticacao', () => {
            expect(component).toBeTruthy();
        });

        describe('Logout', () => {
            it('deve fazer logout do usuario e navegar para a aba de login com mensagem de sucesso', () => {
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Logout efetuado com sucesso.'
                }
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.deslogarUsuario();
    
                expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
                expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalled();
                expect(sessionStorage.getItem('BearerToken')).toBeNull();
                expect(sessionStorage.getItem('TipoUsuario')).toBeNull();
                expect(component.selecionarAba).toHaveBeenCalledWith('login-usuario', mensagem);
            })
    
            it('nao deve fazer logout do usuario se o sistema estiver tentando fazer logout', () => {
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.deslogando = true;
                component.deslogarUsuario();
    
                expect(autenticacaoServiceMock.logout).toHaveBeenCalledTimes(0);
                expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalledTimes(0);
                expect(sessionStorage.getItem('BearerToken')).toEqual('bearer token_autorizacao');
                expect(sessionStorage.getItem('TipoUsuario')).toEqual('USUARIO');
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
            })
    
            it('deve alterar mensagem quando service retornar erro', () => {
                autenticacaoServiceMock.logout.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                )
    
                component.deslogarUsuario();
    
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
    
                component.deslogarUsuario();
    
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
    
                component.deslogarUsuario();
    
                expect(autenticacaoServiceMock.logout).toHaveBeenCalled();
                expect(component.mensagem).toEqual(mensagem);
            })
        })
    })
});