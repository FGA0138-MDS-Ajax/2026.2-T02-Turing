
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { PainelAdmComponent } from './painel-adm.component';
import { UsuarioService } from '../../services/usuario.service';
import { Perfil, Usuario, UsuarioCreateRequest, UsuarioUpdateRequest } from '../../models/usuario.model';
import { Mensagem, TipoMensagem, ERRO_CADASTRO_DEFAULT, ERRO_DESATIVAR_DEFAULT, ERRO_EDICAO_DEFAULT, ERRO_EDICAO_SENHA_DEFAULT, ERRO_LISTAR_DEFAULT, ERRO_REATIVAR_DEFAULT } from '../../models/mensagem.model';
import { HttpResponse } from '@angular/common/http';
import { ERRO_EMAIL_FORMATO, ERRO_EMAIL_VAZIO, ERRO_NOME_TAMANHO, ERRO_NOME_VAZIO, ERRO_SENHA_TAMANHO, ERRO_SENHA_VAZIO, ERRO_TELEFONE_FORMATO } from '../../shared/validacaoUsuario.util';
import { ERRO_CONEXAO_API } from '../../shared/erro.util';

describe('PainelAdmComponent', () => {
    let component: PainelAdmComponent;
    let fixture: ComponentFixture<PainelAdmComponent>;

    let usuarioServiceMock: jasmine.SpyObj<UsuarioService>;
    let usuarioMock1: Usuario;
    let usuarioMock2: Usuario;
    let usuarioMock3: Usuario;
    let cadastroUsuarioMock: UsuarioCreateRequest;
    let edicaoUsuarioMock: UsuarioUpdateRequest;

    const ERRO_GENERICO: string = 'Erro';

    const MENSAGEM_ERRO_GENERICO: Mensagem = {
        tipo: TipoMensagem.ERRO,
        texto: ERRO_GENERICO
    }

    function criarMocks(): void {
        usuarioMock1 = {
            id: 1,
            nome: 'Vitor',
            email: 'vitor@gmail.com',
            ativo: true,
            perfil: Perfil.ADM,
            criado_em: new Date('2026-11-20')
        }

        usuarioMock2 = {
            id: 2,
            nome: 'Ricardo',
            email: 'ricardo@gmail.com',
            ativo: true,
            perfil: Perfil.USUARIO,
            criado_em: new Date('2026-11-22')
        }

        usuarioMock3 = {
            id: 3,
            nome: 'Moretti',
            email: 'moretti@gmail.com',
            ativo: true,
            perfil: Perfil.USUARIO,
            criado_em: new Date('2026-11-25')
        }

        cadastroUsuarioMock = {
            nome: 'Moretti',
            email: 'moretti@gmail.com',
            senha: '12341234',
            telefone: '(61) 99424-2871'
        }

        edicaoUsuarioMock ={
            nome: 'Moretti',
            email: 'moretti@gmail.com',
            telefone: '(61) 99424-2871',
            perfil: Perfil.USUARIO,
            ativo: true
        }
    }

    beforeEach(async () => {
        criarMocks();
        usuarioServiceMock = jasmine.createSpyObj<UsuarioService>(
            'UsuarioService',
            ['listarUsuarios', 'obterUsuario', 'cadastrarUsuario', 'atualizarUsuario', 'excluirUsuario']
        );
        
        usuarioServiceMock.listarUsuarios.and.returnValue(
            of([usuarioMock1, usuarioMock2])
        );

        await TestBed.configureTestingModule({
        imports: [PainelAdmComponent],
        providers: [
            {
                provide: UsuarioService,
                useValue: usuarioServiceMock
            }
        ]
        }).overrideComponent(PainelAdmComponent, {
            set: { template: '' }
        }).compileComponents();

        fixture = TestBed.createComponent(
            PainelAdmComponent
        );
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('deve criar o painel ADM', () => {
        expect(component).toBeTruthy();
    });

    it('deve retornar abaDestaque correta', () => {
        component.abaAtiva = 'listar-usuario';
        expect(component.abaDestaque).toEqual('listar-usuario');
        component.abaAtiva = 'cadastrar-usuario';
        expect(component.abaDestaque).toEqual('listar-usuario');
        component.abaAtiva = 'detalhar-usuario';
        expect(component.abaDestaque).toEqual('listar-usuario');
        component.abaAtiva = 'editar-usuario';
        expect(component.abaDestaque).toEqual('listar-usuario');
    })

    describe('ListarUsuarios', () => {
        it('deve listar os usuarios ao iniciar', () => {
            const spyAtualizarLista = spyOn(component, 'atualizarListaUsuarios');

            component.ngOnInit();

            expect(spyAtualizarLista).toHaveBeenCalledTimes(1);
            expect(usuarioServiceMock.listarUsuarios)
                .toHaveBeenCalledTimes(1);
            expect(component.usuarios)
                .toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            expect(component.abaAtiva)
                .toEqual('listar-usuario');
        });

        it('deve limpar o erro da lista quando tentar listar', () => {
            component.erroLista = ERRO_GENERICO;

            component.atualizarListaUsuarios();

            expect(usuarioServiceMock.listarUsuarios)
                .toHaveBeenCalled();
            expect(component.erroLista).toEqual('');
        });

        it('deve alterar erroLista quando der erro', () => {
            usuarioServiceMock.listarUsuarios.and.returnValue(
                throwError(() => ({
                    error: { detail: ERRO_GENERICO }
                }))
            );

            component.atualizarListaUsuarios();

            expect(component.erroLista)
                .toEqual(
                    ERRO_GENERICO
                );
        });

        it('deve alterar erroLista para a default quando der erro e nao retornar mensagem', () => {
            usuarioServiceMock.listarUsuarios.and.returnValue(
                throwError(() => ({}))
            );

            component.atualizarListaUsuarios();

            expect(component.erroLista)
                .toEqual(
                    ERRO_LISTAR_DEFAULT
                );
        });

        it('deve mandar erro de conexao quando nao conseguir conectar', () => {
            usuarioServiceMock.listarUsuarios.and.returnValue(
                throwError(() => ({
                    status: 0
                }))
            );

            component.atualizarListaUsuarios();

            expect(component.erroLista)
                .toEqual(
                    ERRO_CONEXAO_API
                );
        });
    })

    describe('CadastrarUsuario', () => {
        beforeEach(async () => {
            usuarioServiceMock.cadastrarUsuario.and.returnValue(
                of(usuarioMock3)
            );
        })

        it('deve cadastrar usuario', () => {
            component.formCadastro = cadastroUsuarioMock;

            component.cadastrarUsuario();

            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledWith({
                    nome: cadastroUsuarioMock.nome,
                    email: cadastroUsuarioMock.email,
                    senha: cadastroUsuarioMock.senha,
                    telefone: cadastroUsuarioMock.telefone
                });
            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.SUCESSO,
                texto: 'Usuário Moretti cadastrado com sucesso.'
            })
            expect(component.usuarios)
                .toEqual([
                    usuarioMock1,
                    usuarioMock2,
                    usuarioMock3
                ]);
        });

        it('deve retornar para a listagem de usuarios ao cadastrar com sucesso', () => {
            const spyAlterarAba = spyOn(component, 'selecionarAba').and.callThrough();
            const mensagem = {
                tipo: TipoMensagem.SUCESSO,
                texto: 'Usuário Moretti cadastrado com sucesso.'
            }
            component.formCadastro = cadastroUsuarioMock;

            component.cadastrarUsuario();

            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalled();
            expect(spyAlterarAba)
                .toHaveBeenCalledWith('listar-usuario', mensagem);
            expect(component.mensagem).toEqual(mensagem);
        });

        it('nao deve cadastrar quando o sistema estiver tentando cadastrar', () => {
            component.cadastrando = true;
            component.formCadastro = cadastroUsuarioMock;

            component.cadastrarUsuario();

            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
        });

        it('deve cadastrar sem telefone', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.telefone = null;

            component.cadastrarUsuario();

            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledWith({
                    nome: cadastroUsuarioMock.nome,
                    email: cadastroUsuarioMock.email,
                    senha: cadastroUsuarioMock.senha
                });
            expect(component.usuarios)
                .toEqual([
                    usuarioMock1,
                    usuarioMock2,
                    usuarioMock3
                ]);
        });

        it('deve aceitar string vazia como sem telefone', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.telefone = '';

            component.cadastrarUsuario();

            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledWith({
                    nome: cadastroUsuarioMock.nome,
                    email: cadastroUsuarioMock.email,
                    senha: cadastroUsuarioMock.senha
                });
            expect(component.usuarios)
                .toEqual([
                    usuarioMock1,
                    usuarioMock2,
                    usuarioMock3
                ]);
        });

        it('deve retornar erros de formulario quando nao preencher os campos', () => {
            component.formCadastro = {} as UsuarioCreateRequest;

            component.cadastrarUsuario();

            expect(component.errosFormCadastro).toEqual({
                nome: ERRO_NOME_VAZIO,
                email: ERRO_EMAIL_VAZIO,
                senha: ERRO_SENHA_VAZIO
            })
            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando nome e menor que 4 caracteres', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.nome = 'Ela';

            component.cadastrarUsuario();

            expect(component.errosFormCadastro).toEqual({
                nome: ERRO_NOME_TAMANHO,
            })
            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando email nao estiver no formato correto', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.email = 'emal@';

            component.cadastrarUsuario();

            expect(component.errosFormCadastro).toEqual({
                email: ERRO_EMAIL_FORMATO,
            })
            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando senha for menor que 8 caracteres', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.senha = '123123';

            component.cadastrarUsuario();

            expect(component.errosFormCadastro).toEqual({
                senha: ERRO_SENHA_TAMANHO
            })
            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando telefone nao estiver no formato correto', () => {
            component.formCadastro = cadastroUsuarioMock;
            component.formCadastro.telefone = '123123';

            component.cadastrarUsuario();

            expect(component.errosFormCadastro).toEqual({
                telefone: ERRO_TELEFONE_FORMATO
            })
            expect(usuarioServiceMock.cadastrarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve alterar mensagem quando der erro no cadastro', () => {
            component.formCadastro = cadastroUsuarioMock;

            usuarioServiceMock.cadastrarUsuario.and.returnValue(
                throwError(() => ({
                    error: { detail: ERRO_GENERICO }
                }))
            );

            component.cadastrarUsuario();

            expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO)
        });

        it('deve alterar mensagem para a default quando der erro no cadastro e nao retornar mensagem', () => {
            component.formCadastro = cadastroUsuarioMock;

            usuarioServiceMock.cadastrarUsuario.and.returnValue(
                throwError(() => ({}))
            );

            component.cadastrarUsuario();

            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.ERRO,
                texto: ERRO_CADASTRO_DEFAULT
            })
        });

        it('deve mandar erro de conexao quando nao conseguir conectar', () => {
            component.formCadastro = cadastroUsuarioMock;

            usuarioServiceMock.cadastrarUsuario.and.returnValue(
                throwError(() => ({
                    status: 0
                }))
            );

            component.cadastrarUsuario();

            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.ERRO,
                texto: ERRO_CONEXAO_API
            })
        });

        it('deve limpar mensagem quando revalidaro cadastro', () => {
            component.mensagem = MENSAGEM_ERRO_GENERICO;
            
            component.revalidarCadastro();
            
            expect(component.mensagem).toBeNull()
        });

        it('nao deve validar o formulario de cadastro ate o usuario tentar cadastrar', () => {
            component.tentouCadastrar = false;
            component.errosFormCadastro = {
                nome: ERRO_GENERICO
            }
            
            component.revalidarCadastro();
            
            expect(component.errosFormCadastro).toEqual({
                nome: ERRO_GENERICO
            })
        });

        it('deve validar o formulario de cadastro depois que o usuario tentar cadastrar', () => {
            component.tentouCadastrar = true;
            component.formCadastro = cadastroUsuarioMock;
            component.errosFormCadastro = {
                nome: ERRO_GENERICO
            }
            
            component.revalidarCadastro();
            
            expect(component.errosFormCadastro).toEqual({});
        });
    })

    describe('DetalharUsuario', () => {
        it('deve preencher os valores do usuario e selecionar a aba do detalhamento quando abrir a tela de detalhes', () => {
            spyOn(component, 'selecionarAba').and.callThrough;
            expect(component.usuarioDetalhado).toEqual({} as Usuario);

            component.abrirDetalhes(usuarioMock1);

            expect(component.usuarioDetalhado).toEqual(usuarioMock1);
            expect(component.selecionarAba).toHaveBeenCalledWith('detalhar-usuario', null);
        })

        it('deve limpar a mensagem quando abrir a tela de detalhes', () => {
            component.mensagem = MENSAGEM_ERRO_GENERICO;

            component.abrirDetalhes(usuarioMock1);

            expect(component.usuarioDetalhado).toEqual(usuarioMock1);
            expect(component.mensagem).toBeNull();
        })
    })

    describe('EditarUsuario', () => {
        it('deve preencher os valores, limpar campos de tratamento de tela e selecionar a aba de edicao quando abrir a tela de edicao', () => {
            spyOn(component, 'selecionarAba').and.callThrough;
            expect(component.usuarioEditado).toEqual({} as Usuario);

            component.abrirEdicao(usuarioMock1);

            expect(component.tentouEditar).toEqual(false);
            expect(component.editando).toEqual(false);
            expect(component.errosFormEdicao).toEqual({});
            expect(component.usuarioEditado).toEqual(usuarioMock1);
            expect(component.formEdicao).toEqual({
                nome: usuarioMock1.nome,
                email: usuarioMock1.email,
                perfil: usuarioMock1.perfil,
                telefone: usuarioMock1.telefone,
                ativo: usuarioMock1.ativo
            } as UsuarioUpdateRequest);
            expect(component.selecionarAba).toHaveBeenCalledWith('editar-usuario', null);
        })

        it('deve limpar a mensagem quando abrir a tela de edicao', () => {
            component.mensagem = MENSAGEM_ERRO_GENERICO;

            component.abrirEdicao(usuarioMock1);

            expect(component.usuarioEditado).toEqual(usuarioMock1);
            expect(component.mensagem).toBeNull();
        })

        it('deve retornar erros de formulario quando alterar os campos para vazio', () => {
            component.formEdicao = {} as UsuarioUpdateRequest;

            component.atualizarUsuario();

            expect(component.errosFormEdicao).toEqual({
                nome: ERRO_NOME_VAZIO,
                email: ERRO_EMAIL_VAZIO,
            })
            expect(usuarioServiceMock.atualizarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando nome e menor que 4 caracteres', () => {
            component.formEdicao = edicaoUsuarioMock;
            component.formEdicao.nome = 'Ela';

            component.atualizarUsuario();

            expect(component.errosFormEdicao).toEqual({
                nome: ERRO_NOME_TAMANHO,
            })
            expect(usuarioServiceMock.atualizarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando email nao estiver no formato correto', () => {
            component.formEdicao = edicaoUsuarioMock;
            component.formEdicao.email = 'emal@';

            component.atualizarUsuario();

            expect(component.errosFormEdicao).toEqual({
                email: ERRO_EMAIL_FORMATO,
            })
            expect(usuarioServiceMock.atualizarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve retornar erro quando telefone nao estiver no formato correto', () => {
            component.formEdicao = edicaoUsuarioMock;
            component.formEdicao.telefone = '123123';

            component.atualizarUsuario();

            expect(component.errosFormEdicao).toEqual({
                telefone: ERRO_TELEFONE_FORMATO
            })
            expect(usuarioServiceMock.atualizarUsuario)
                .toHaveBeenCalledTimes(0);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioMock2
            ]);
        });

        it('deve alterar mensagem quando der erro na edicao', () => {
            component.formEdicao = edicaoUsuarioMock;

            usuarioServiceMock.atualizarUsuario.and.returnValue(
                throwError(() => ({
                    error: { detail: ERRO_GENERICO }
                }))
            );

            component.atualizarUsuario();

            expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
        });

        it('deve alterar mensagem para a default quando der erro na edicao e nao retornar mensagem', () => {
            component.formEdicao = edicaoUsuarioMock;

            usuarioServiceMock.atualizarUsuario.and.returnValue(
                throwError(() => ({}))
            );

            component.atualizarUsuario();

            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.ERRO,
                texto: ERRO_EDICAO_DEFAULT
            })
        });

        it('deve mandar erro de conexao quando nao conseguir conectar', () => {
            component.formEdicao = edicaoUsuarioMock;

            usuarioServiceMock.atualizarUsuario.and.returnValue(
                throwError(() => ({
                    status: 0
                }))
            );

            component.atualizarUsuario();

            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.ERRO,
                texto: ERRO_CONEXAO_API
            })
        });

        it('deve limpar mensagem quando revalidar a edicao', () => {
            component.mensagem = MENSAGEM_ERRO_GENERICO;
            
            component.revalidarEdicao();
            
            expect(component.mensagem).toBeNull()
        });

        it('nao deve validar o formulario de edicao ate o usuario tentar confirmar a edicao', () => {
            component.tentouEditar = false;
            component.errosFormEdicao = {
                nome: ERRO_GENERICO
            };
            
            component.revalidarEdicao();
            
            expect(component.errosFormEdicao).toEqual({
                nome: ERRO_GENERICO
            });
        });

        it('deve validar o formulario de edicao depois que o usuario tentar editar', () => {
            component.tentouEditar = true;
            component.formEdicao = edicaoUsuarioMock;
            component.errosFormEdicao = {
            }
            
            component.revalidarEdicao();
            
            expect(component.errosFormEdicao).toEqual({})
        });

        it('nao deve atualizar o usuario e gerar mensagem de erro quando nao tiver mudancas de dados', () => {
            component.abrirEdicao(usuarioMock1);
            
            component.atualizarUsuario();
            
            expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledTimes(0);
            expect(component.mensagem).toEqual({
                tipo: TipoMensagem.ERRO,
                texto: 'Nenhuma mudança a ser efetivada.'
            })
        });

        it('deve atualizar o usuario', () => {
            const usuarioAtualizado: Usuario = {
                id: 2,
                nome: 'Ricardos',
                email: 'ric@gmail.com',
                ativo: true,
                perfil: Perfil.ADM,
                criado_em: new Date('2026-11-22')
            }
            const mensagem: Mensagem ={
                tipo: TipoMensagem.SUCESSO,
                texto: 'Usuário Ricardos atualizado com sucesso.'
            }
            usuarioServiceMock.atualizarUsuario.and.returnValue(of(usuarioAtualizado));
            usuarioServiceMock.listarUsuarios.and.returnValue(of([usuarioMock1, usuarioAtualizado]));
            spyOn(component, 'selecionarAba').and.callThrough();
            spyOn(component, 'atualizarUsuario').and.callThrough();

            component.abrirEdicao(usuarioMock2);

            component.formEdicao.nome = 'Ricardos';
            component.formEdicao.email = 'ric@gmail.com';
            component.formEdicao.perfil = Perfil.ADM;

            component.atualizarUsuario();
            
            expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                usuarioMock2.id,
                {
                    nome: component.formEdicao.nome,
                    email: component.formEdicao.email,
                    perfil: component.formEdicao.perfil 
                }
            );
            expect(component.selecionarAba).toHaveBeenCalledWith('listar-usuario', mensagem)
            expect(component.mensagem).toEqual(mensagem);
            expect(component.usuarios).toEqual([
                usuarioMock1,
                usuarioAtualizado
            ]);
        });

        describe('DesativarUsuario', () => {
            it('deve desativar o usuario e abrir a listagem dos usuarios com mensagem de sucesso', () => {
                const usuarioDesativado: Usuario = {
                    id: 2,
                    nome: 'Ricardo',
                    email: 'ricardo@gmail.com',
                    ativo: false,
                    perfil: Perfil.USUARIO,
                    criado_em: new Date('2026-11-22')
                }
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Usuário Ricardo desativado com sucesso.'
                }
                usuarioServiceMock.excluirUsuario.and.returnValue(of({
                    status: 204
                } as HttpResponse<any>));
                usuarioServiceMock.listarUsuarios.and.returnValue(of([usuarioMock1, usuarioDesativado]));
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.abrirEdicao(usuarioMock2);
    
                component.desativarUsuario();
                
                expect(usuarioServiceMock.excluirUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id
                );
                expect(component.selecionarAba).toHaveBeenCalledWith('listar-usuario', mensagem)
                expect(component.mensagem).toEqual(mensagem);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioDesativado
                ]);
            });
    
            it('nao deve tentar desativar o usuario quando o sistema estiver tentando editar o usuario', () => {
                component.abrirEdicao(usuarioMock2);
    
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.editando = true;
    
                component.desativarUsuario();
                
                expect(usuarioServiceMock.excluirUsuario).toHaveBeenCalledTimes(0);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual(null);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve alterar mensagem quando der erro na reativação', () => {
                usuarioServiceMock.excluirUsuario.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.desativarUsuario();
                
                expect(usuarioServiceMock.excluirUsuario).toHaveBeenCalledWith(usuarioMock2.id);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve alterar mensagem para a default quando der erro na desativação e nao retornar mensagem', () => {
                usuarioServiceMock.excluirUsuario.and.returnValue(
                    throwError(() => ({}))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.desativarUsuario();
                
                expect(usuarioServiceMock.excluirUsuario).toHaveBeenCalledWith(usuarioMock2.id);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual({
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_DESATIVAR_DEFAULT
                });
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve mandar erro de conexao quando nao conseguir conectar', () => {
                usuarioServiceMock.excluirUsuario.and.returnValue(
                    throwError(() => ({
                        status: 0
                    }))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.desativarUsuario();
                
                expect(usuarioServiceMock.excluirUsuario).toHaveBeenCalledWith(usuarioMock2.id);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual({
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CONEXAO_API
                })
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
        })

        describe('ReativarUsuario', () => {
            it('deve reativar o usuario e abrir a listagem dos usuarios com mensagem de sucesso', () => {
                const usuarioReativado: Usuario = {
                    id: 2,
                    nome: 'Ricardo',
                    email: 'ricardo@gmail.com',
                    ativo: false,
                    perfil: Perfil.USUARIO,
                    criado_em: new Date('2026-11-22')
                }
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Usuário Ricardo reativado com sucesso.'
                }
                usuarioServiceMock.atualizarUsuario.and.returnValue(of(usuarioReativado));
                usuarioServiceMock.listarUsuarios.and.returnValue(of([usuarioMock1, usuarioReativado]));
                spyOn(component, 'selecionarAba').and.callThrough();
    
                component.usuarios[1].ativo = false;
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
    
                component.abrirEdicao(usuarioMock2);
    
                component.reativarUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        ativo: true
                    }
                );
                expect(component.selecionarAba).toHaveBeenCalledWith('listar-usuario', mensagem)
                expect(component.mensagem).toEqual(mensagem);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioReativado
                ]);
            });
    
            it('nao deve tentar reativar o usuario quando o sistema estiver tentando editar o usuario', () => {
                component.usuarios[1].ativo = false;
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
                component.abrirEdicao(usuarioMock2);
    
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
                component.editando = true;
    
                component.reativarUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledTimes(0);
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual(null);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve alterar mensagem quando der erro na reativação', () => {
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.reativarUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        ativo: true
                    }
                );
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve alterar mensagem para a default quando der erro na reativação e nao retornar mensagem', () => {
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({}))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.reativarUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        ativo: true
                    }
                );
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual({
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_REATIVAR_DEFAULT
                });
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
    
            it('deve mandar erro de conexao quando nao conseguir conectar', () => {
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({
                        status: 0
                    }))
                );
                component.abrirEdicao(usuarioMock2);
                spyOn(component, 'selecionarAba');
                spyOn(component, 'listarUsuarios');
    
                component.reativarUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        ativo: true
                    }
                );
                expect(component.selecionarAba).toHaveBeenCalledTimes(0);
                expect(component.listarUsuarios).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toEqual({
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CONEXAO_API
                })
                expect(component.usuarios).toEqual([
                    usuarioMock1,
                    usuarioMock2
                ]);
            });
        })

        describe('AlterarSenha', () => {
            it('deve abrir a modal de edicao de senha', () => {
                component.abrirEdicaoSenha();
    
                expect(component.alterarSenha).toBeTrue();
            })

            it('deve limpar dados de edicao e revalidar edicao quando fechar a modal de edicao de senha', () => {
                spyOn(component, 'revalidarEdicao').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();
                component.formEdicao.senha = 'AAAA';
                component.mensagem = MENSAGEM_ERRO_GENERICO;
                component.atualizarSenhaUsuario();

                expect(component.errosFormEdicao).toEqual({
                    senha: ERRO_SENHA_TAMANHO
                });

                component.fecharEdicaoSenha(null);

                expect(component.formEdicao).toEqual({
                    nome: usuarioMock2.nome,
                    email: usuarioMock2.email,
                    perfil: usuarioMock2.perfil,
                    telefone: usuarioMock2.telefone,
                    ativo: usuarioMock2.ativo
                } as UsuarioUpdateRequest);
                expect(component.errosFormEdicao).toEqual({});
                expect(component.revalidarEdicao).toHaveBeenCalled();
                expect(component.tentouEditarSenha).toBeFalse();
                expect(component.mensagem).toBeNull()
                expect(component.alterarSenha).toBeFalse();
            })

            it('deve alterar a senha do usuario', () => {
                const mensagem: Mensagem ={
                    tipo: TipoMensagem.SUCESSO,
                    texto: 'Senha do usuário Ricardo alterada com sucesso.'
                }
                const senhaNova: string = '12345678'
                usuarioServiceMock.atualizarUsuario.and.returnValue(of(usuarioMock2));
                spyOn(component, 'fecharEdicaoSenha').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();

                component.formEdicao.senha = senhaNova;

                component.atualizarSenhaUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        senha: senhaNova
                    }
                );
                expect(component.fecharEdicaoSenha).toHaveBeenCalledWith(mensagem);
                expect(component.mensagem).toEqual(mensagem);
            })

            it('nao deve alterar a senha do usuario se o sistema estiver o editando', () => {
                const senhaNova: string = '12345678';
                spyOn(component, 'fecharEdicaoSenha').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();

                component.editando = true;

                component.formEdicao.senha = senhaNova;

                component.atualizarSenhaUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledTimes(0);
                expect(component.fecharEdicaoSenha).toHaveBeenCalledTimes(0);
                expect(component.mensagem).toBeNull();
            })

            it('deve retornar erro quando senha for vazia', () => {
                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();

                component.atualizarSenhaUsuario();
                
                expect(component.errosFormEdicao).toEqual({
                    senha: ERRO_SENHA_VAZIO
                })
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledTimes(0);
            });

            it('deve retornar erro quando senha for menor que 8 caracteres', () => {
                const senhaNova: string = '1234';

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();

                component.formEdicao.senha = senhaNova;

                component.atualizarSenhaUsuario();
                
                expect(component.errosFormEdicao).toEqual({
                    senha: ERRO_SENHA_TAMANHO
                })
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledTimes(0);
            });

            it('deve alterar mensagem e fechar modal quando der erro na edicao da senha', () => {
                const senhaNova: string = '12345678'
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({
                        error: { detail: ERRO_GENERICO }
                    }))
                );
                spyOn(component, 'fecharEdicaoSenha').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();
                component.formEdicao.senha = senhaNova;
                component.atualizarSenhaUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        senha: senhaNova
                    }
                );
                expect(component.fecharEdicaoSenha).toHaveBeenCalledWith(MENSAGEM_ERRO_GENERICO);
                expect(component.mensagem).toEqual(MENSAGEM_ERRO_GENERICO);
                expect(component.alterarSenha).toBeFalse();
            });
    
            it('deve alterar mensagem para a default e fechar modal quando der erro na edicao da senha e nao retornar mensagem', () => {
                const senhaNova: string = '12345678';
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_EDICAO_SENHA_DEFAULT
                }
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({}))
                );
                spyOn(component, 'fecharEdicaoSenha').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();
                component.formEdicao.senha = senhaNova;
                component.atualizarSenhaUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        senha: senhaNova
                    }
                );
                expect(component.fecharEdicaoSenha).toHaveBeenCalledWith(mensagem);
                expect(component.mensagem).toEqual(mensagem);
                expect(component.alterarSenha).toBeFalse();
            });
    
            it('deve mandar erro de conexao quando nao conseguir conectar', () => {
                const senhaNova: string = '12345678';
                const mensagem: Mensagem = {
                    tipo: TipoMensagem.ERRO,
                    texto: ERRO_CONEXAO_API
                }
                usuarioServiceMock.atualizarUsuario.and.returnValue(
                    throwError(() => ({
                        status: 0
                    }))
                );
                spyOn(component, 'fecharEdicaoSenha').and.callThrough();

                component.abrirEdicao(usuarioMock2);
                component.abrirEdicaoSenha();
                component.formEdicao.senha = senhaNova;
                component.atualizarSenhaUsuario();
                
                expect(usuarioServiceMock.atualizarUsuario).toHaveBeenCalledWith(
                    usuarioMock2.id,
                    {
                        senha: senhaNova
                    }
                );
                expect(component.fecharEdicaoSenha).toHaveBeenCalledWith(mensagem);
                expect(component.mensagem).toEqual(mensagem);
                expect(component.alterarSenha).toBeFalse();
            });

            it('nao deve validar a senha ate o usuario tentar efetivar', () => {
                component.tentouEditarSenha = false;
                component.formEdicao.senha = '12341234';
                component.errosFormEdicao = {
                    senha: ERRO_GENERICO
                };
                component.revalidarEdicaoSenha();

                expect(component.errosFormEdicao).toEqual({
                    senha: ERRO_GENERICO
                });
            });

            it('deve validar a senha após o usuario tentar efetivar', () => {
                component.tentouEditarSenha = true;
                component.formEdicao.senha = '12341234';
                component.errosFormEdicao = {
                    senha: ERRO_GENERICO
                }
                component.revalidarEdicaoSenha();

                expect(component.errosFormEdicao).toEqual({});
            });

            it('deve limpar a mensagem ao usuario tentar efetivar a mudanca de senha', () => {
                component.mensagem = MENSAGEM_ERRO_GENERICO;

                component.revalidarEdicaoSenha();

                expect(component.mensagem).toBeNull();
            });
        })
    })
    
});