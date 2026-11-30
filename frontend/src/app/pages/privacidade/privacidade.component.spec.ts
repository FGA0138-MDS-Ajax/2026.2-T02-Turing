import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import {
  ERRO_CONFIRMACAO_EXCLUSAO,
  ERRO_SENHA_EXCLUSAO,
  NOME_ARQUIVO_EXPORTACAO,
  PrivacidadeComponent
} from './privacidade.component';
import { PrivacidadeService } from '../../services/privacidade.service';
import { AutenticacaoService } from '../../services/autenticacao.service';
import {
  ERRO_EXCLUIR_CONTA_DEFAULT,
  ERRO_EXPORTAR_DADOS_DEFAULT,
  TipoMensagem
} from '../../models/mensagem.model';

describe('PrivacidadeComponent (LGPD - C08.1)', () => {
  let component: PrivacidadeComponent;
  let fixture: ComponentFixture<PrivacidadeComponent>;
  let privacidadeServiceMock: jasmine.SpyObj<PrivacidadeService>;
  let autenticacaoServiceMock: jasmine.SpyObj<AutenticacaoService>;

  beforeEach(async () => {
    sessionStorage.clear();

    privacidadeServiceMock = jasmine.createSpyObj<PrivacidadeService>(
      'PrivacidadeService',
      ['obterPolitica', 'exportarMeusDados', 'excluirMinhaConta']
    );
    privacidadeServiceMock.obterPolitica.and.returnValue(of({ versao: '2.0' }));

    autenticacaoServiceMock = jasmine.createSpyObj<AutenticacaoService>(
      'AutenticacaoService',
      ['removerSessionLogin']
    );

    await TestBed.configureTestingModule({
      imports: [PrivacidadeComponent],
      providers: [
        { provide: PrivacidadeService, useValue: privacidadeServiceMock },
        { provide: AutenticacaoService, useValue: autenticacaoServiceMock },
        provideRouter([])
      ]
    }).overrideComponent(PrivacidadeComponent, {
      set: { template: '' }
    }).compileComponents();

    fixture = TestBed.createComponent(PrivacidadeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('deve manter a versao padrao do texto se nao conseguir pegar a versao', () => {
    privacidadeServiceMock.obterPolitica.and.returnValue(
      throwError(() => {
        error: 'Erro'
      })
    );

    fixture = TestBed.createComponent(PrivacidadeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.versaoPolitica).toEqual('1.0')
  })

  it('deve carregar a versao vigente da politica', () => {
    expect(privacidadeServiceMock.obterPolitica).toHaveBeenCalled();
    expect(component.versaoPolitica).toBe('2.0');
  });

  it('deve indicar se o usuario esta logado e se e ADM', () => {
    expect(component.logado).toBeFalse();

    sessionStorage.setItem('BearerToken', 'Bearer abc');
    sessionStorage.setItem('TipoUsuario', 'ADM');

    expect(component.logado).toBeTrue();
    expect(component.ehAdm).toBeTrue();
  });

  describe('Exportar dados', () => {
    it('deve baixar o arquivo JSON com os dados', () => {
      const arquivo = new Blob(['{}'], { type: 'application/json' });
      privacidadeServiceMock.exportarMeusDados.and.returnValue(of(arquivo));

      const link = document.createElement('a');
      spyOn(link, 'click');
      spyOn(document, 'createElement').and.returnValue(link);
      spyOn(URL, 'createObjectURL').and.returnValue('blob:teste');
      spyOn(URL, 'revokeObjectURL');

      component.exportarDados();

      expect(URL.createObjectURL).toHaveBeenCalledWith(arquivo);
      expect(link.download).toBe(NOME_ARQUIVO_EXPORTACAO);
      expect(link.click).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:teste');
      expect(component.mensagem?.tipo).toBe(TipoMensagem.SUCESSO);
      expect(component.exportando).toBeFalse();
    });

    it('deve mostrar erro padrao quando a exportacao falhar', () => {
      privacidadeServiceMock.exportarMeusDados.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500 }))
      );

      component.exportarDados();

      expect(component.mensagem).toEqual({
        tipo: TipoMensagem.ERRO,
        texto: ERRO_EXPORTAR_DADOS_DEFAULT
      });
      expect(component.exportando).toBeFalse();
    });

    it('nao deve exportar duas vezes ao mesmo tempo', () => {
      component.exportando = true;

      component.exportarDados();

      expect(privacidadeServiceMock.exportarMeusDados).not.toHaveBeenCalled();
    });
  });

  describe('Excluir conta', () => {
    it('deve exigir senha e confirmacao', () => {
      component.excluirConta();

      expect(component.errosExclusao).toEqual({
        senha: ERRO_SENHA_EXCLUSAO,
        confirmacao: ERRO_CONFIRMACAO_EXCLUSAO
      });
      expect(privacidadeServiceMock.excluirMinhaConta).not.toHaveBeenCalled();
    });

    it('deve excluir a conta e encerrar a sessao local', () => {
      privacidadeServiceMock.excluirMinhaConta.and.returnValue(
        of(new HttpResponse({ status: 204 }))
      );
      component.senhaExclusao = 'SenhaSegura123';
      component.confirmouExclusao = true;

      component.excluirConta();

      expect(privacidadeServiceMock.excluirMinhaConta).toHaveBeenCalledWith('SenhaSegura123');
      expect(autenticacaoServiceMock.removerSessionLogin).toHaveBeenCalled();
      expect(component.senhaExclusao).toBe('');
      expect(component.mensagem?.tipo).toBe(TipoMensagem.SUCESSO);
    });

    it('deve mostrar o motivo enviado pela API (ex.: senha incorreta)', () => {
      privacidadeServiceMock.excluirMinhaConta.and.returnValue(
        throwError(() => new HttpErrorResponse({
          status: 401,
          error: { detail: 'Senha incorreta.' }
        }))
      );
      component.senhaExclusao = 'errada';
      component.confirmouExclusao = true;

      component.excluirConta();

      expect(component.mensagem).toEqual({
        tipo: TipoMensagem.ERRO,
        texto: 'Senha incorreta.'
      });
      expect(autenticacaoServiceMock.removerSessionLogin).not.toHaveBeenCalled();
      expect(component.excluindo).toBeFalse();
    });

    it('deve usar mensagem padrao quando a API nao explicar o erro', () => {
      privacidadeServiceMock.excluirMinhaConta.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500 }))
      );
      component.senhaExclusao = 'SenhaSegura123';
      component.confirmouExclusao = true;

      component.excluirConta();

      expect(component.mensagem?.texto).toBe(ERRO_EXCLUIR_CONTA_DEFAULT);
    });
  });

  it('deve levar para a tela de login', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');

    component.irParaLogin();

    expect(router.navigate).toHaveBeenCalledWith(['autenticacao']);
  });
});
