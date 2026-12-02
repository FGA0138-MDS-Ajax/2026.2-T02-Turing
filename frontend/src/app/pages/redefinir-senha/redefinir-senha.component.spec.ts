import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ERRO_CONFIRMACAO_SENHA, RedefinirSenhaComponent } from './redefinir-senha.component';
import { AutenticacaoService } from '../../services/autenticacao.service';
import { ERRO_REDEFINIR_SENHA_DEFAULT, TipoMensagem } from '../../models/mensagem.model';
import { ERRO_SENHA_TAMANHO } from '../../shared/validacaoUsuario.util';

describe('RedefinirSenhaComponent', () => {
  let component: RedefinirSenhaComponent;
  let fixture: ComponentFixture<RedefinirSenhaComponent>;
  let router: Router;
  let autenticacaoServiceMock: jasmine.SpyObj<AutenticacaoService>;

  const TOKEN = 'token-do-email-123';

  async function criarComponente(token: string | null): Promise<void> {
    autenticacaoServiceMock = jasmine.createSpyObj<AutenticacaoService>(
      'AutenticacaoService',
      ['validarLinkRedefinicao', 'redefinirSenha', 'removerSessionLogin']
    );
    autenticacaoServiceMock.validarLinkRedefinicao.and.returnValue(of({ valido: true }));

    await TestBed.configureTestingModule({
      imports: [RedefinirSenhaComponent],
      providers: [
        { provide: AutenticacaoService, useValue: autenticacaoServiceMock },
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(token ? { token } : {})
            }
          }
        }
      ]
    }).overrideComponent(RedefinirSenhaComponent, {
      set: { template: '' }
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(RedefinirSenhaComponent);
    component = fixture.componentInstance;
  }

  describe('Com token no link', () => {
    beforeEach(async () => {
      await criarComponente(TOKEN);
    });

    it('deve conferir o link e mostrar o formulario', () => {
      fixture.detectChanges();

      expect(autenticacaoServiceMock.validarLinkRedefinicao).toHaveBeenCalledWith(TOKEN);
      expect(component.estado).toBe('formulario');
    });

    it('deve tirar o token da barra de endereco', () => {
      fixture.detectChanges();

      expect(router.navigate).toHaveBeenCalledWith([], { queryParams: {}, replaceUrl: true });
    });

    it('deve mostrar link invalido quando a API recusar o token', () => {
      autenticacaoServiceMock.validarLinkRedefinicao.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 400 }))
      );

      fixture.detectChanges();

      expect(component.estado).toBe('invalido');
      expect(component.mensagem).toBeNull();
    });

    it('deve mostrar erro de conexao sem travar na tela de carregamento', () => {
      autenticacaoServiceMock.validarLinkRedefinicao.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 0 }))
      );

      fixture.detectChanges();

      expect(component.estado).toBe('invalido');
      expect(component.mensagem?.tipo).toBe(TipoMensagem.ERRO);
    });

    describe('Formulario', () => {
      beforeEach(() => {
        fixture.detectChanges();
      });

      it('deve exigir senha com 8 caracteres', () => {
        component.novaSenha = '123';
        component.confirmarSenha = '123';

        component.salvarNovaSenha();

        expect(component.erros.novaSenha).toBe(ERRO_SENHA_TAMANHO);
        expect(autenticacaoServiceMock.redefinirSenha).not.toHaveBeenCalled();
      });

      it('deve exigir que as senhas sejam iguais', () => {
        component.novaSenha = 'NovaSenha123';
        component.confirmarSenha = 'OutraSenha123';

        component.salvarNovaSenha();

        expect(component.erros.confirmarSenha).toBe(ERRO_CONFIRMACAO_SENHA);
        expect(autenticacaoServiceMock.redefinirSenha).not.toHaveBeenCalled();
      });

      it('deve salvar a nova senha e encerrar a sessao local', () => {
        autenticacaoServiceMock.redefinirSenha.and.returnValue(
          of(new HttpResponse({ status: 204 }))
        );
        component.novaSenha = 'NovaSenha123';
        component.confirmarSenha = 'NovaSenha123';

        component.salvarNovaSenha();

        expect(autenticacaoServiceMock.redefinirSenha).toHaveBeenCalledWith(TOKEN, 'NovaSenha123');
        expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalled();
        expect(component.estado).toBe('concluido');
        expect(component.novaSenha).toBe('');
        expect(component.salvando).toBeFalse();
      });

      it('nao deve salvar duas vezes ao mesmo tempo', () => {
        component.novaSenha = 'NovaSenha123';
        component.confirmarSenha = 'NovaSenha123';
        component.salvando = true;

        component.salvarNovaSenha();

        expect(autenticacaoServiceMock.redefinirSenha).not.toHaveBeenCalled();
      });

      it('deve mostrar link invalido se ele expirar antes de salvar', () => {
        autenticacaoServiceMock.redefinirSenha.and.returnValue(
          throwError(() => new HttpErrorResponse({ status: 400 }))
        );
        component.novaSenha = 'NovaSenha123';
        component.confirmarSenha = 'NovaSenha123';

        component.salvarNovaSenha();

        expect(component.estado).toBe('invalido');
        expect(component.salvando).toBeFalse();
      });

      it('deve manter o formulario e mostrar erro em falha do servidor', () => {
        autenticacaoServiceMock.redefinirSenha.and.returnValue(
          throwError(() => new HttpErrorResponse({ status: 500 }))
        );
        component.novaSenha = 'NovaSenha123';
        component.confirmarSenha = 'NovaSenha123';

        component.salvarNovaSenha();

        expect(component.estado).toBe('formulario');
        expect(component.mensagem).toEqual({
          tipo: TipoMensagem.ERRO,
          texto: ERRO_REDEFINIR_SENHA_DEFAULT
        });
      });

      it('deve levar para a tela de login', () => {
        component.irParaLogin();

        expect(router.navigate).toHaveBeenCalledWith(['autenticacao']);
      });
    });
  });

  describe('Sem token no link', () => {
    beforeEach(async () => {
      await criarComponente(null);
    });

    it('deve mostrar link invalido sem chamar a API', () => {
      fixture.detectChanges();

      expect(component.estado).toBe('invalido');
      expect(autenticacaoServiceMock.validarLinkRedefinicao).not.toHaveBeenCalled();
    });
  });
});
