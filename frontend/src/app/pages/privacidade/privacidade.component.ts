import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { PrivacidadeService } from '../../services/privacidade.service';
import { AutenticacaoService } from '../../services/autenticacao.service';
import { mensagemDeErro } from '../../shared/erro.util';
import {
  ERRO_EXCLUIR_CONTA_DEFAULT,
  ERRO_EXPORTAR_DADOS_DEFAULT,
  Mensagem,
  TipoMensagem
} from '../../models/mensagem.model';
import { Perfil } from '../../models/usuario.model';

export const VERSAO_POLITICA_PADRAO = '1.0';
export const NOME_ARQUIVO_EXPORTACAO = 'meus-dados-openroute.json';
export const ERRO_SENHA_EXCLUSAO = 'Digite sua senha para confirmar.';
export const ERRO_CONFIRMACAO_EXCLUSAO = 'Marque a confirmação para continuar.';

// LGPD (C08.1): Politica de Privacidade e direitos do titular.
@Component({
  selector: 'app-privacidade',
  imports: [CommonModule, FormsModule, NavbarComponent, RouterLink],
  templateUrl: './privacidade.component.html',
  styleUrls: ['../../shared/painel-base.css', './privacidade.component.css']
})
export class PrivacidadeComponent implements OnInit, OnDestroy {
  public versaoPolitica = VERSAO_POLITICA_PADRAO;
  public mensagem: Mensagem | null = null;

  public exportando = false;
  public excluindo = false;

  public senhaExclusao = '';
  public confirmouExclusao = false;
  public errosExclusao: { senha?: string; confirmacao?: string } = {};

  private readonly _destroy$ = new Subject<void>();

  constructor(
    private _cdr: ChangeDetectorRef,
    private _privacidadeService: PrivacidadeService,
    private _autenticacaoService: AutenticacaoService,
    private _router: Router
  ) {}

  get logado(): boolean {
    return !!sessionStorage.getItem('BearerToken');
  }

  get ehAdm(): boolean {
    return sessionStorage.getItem('TipoUsuario') === Perfil.ADM;
  }

  ngOnInit(): void {
    this._privacidadeService.obterPolitica().pipe(
      takeUntil(this._destroy$)
    ).subscribe({
      next: (politica) => {
        this.versaoPolitica = politica.versao;
        this._cdr.detectChanges();
      },
      // Sem API, mantem a versao padrao do texto.
      error: () => {}
    });
  }

  ngOnDestroy(): void {
    this._destroy$.next();
    this._destroy$.complete();
  }

  exportarDados(): void {
    if (this.exportando) {
      return;
    }

    this.exportando = true;
    this.mensagem = null;

    this._privacidadeService.exportarMeusDados().pipe(
      takeUntil(this._destroy$)
    ).subscribe({
      next: (arquivo: Blob) => {
        this._baixarArquivo(arquivo, NOME_ARQUIVO_EXPORTACAO);
        this.mensagem = {
          tipo: TipoMensagem.SUCESSO,
          texto: 'Seus dados foram exportados.'
        };
        this.exportando = false;
        this._cdr.detectChanges();
      },
      error: (erro) => {
        this.mensagem = {
          tipo: TipoMensagem.ERRO,
          texto: mensagemDeErro(erro, ERRO_EXPORTAR_DADOS_DEFAULT)
        };
        this.exportando = false;
        this._cdr.detectChanges();
      }
    });
  }

  excluirConta(): void {
    if (this.excluindo || !this._validarExclusao()) {
      return;
    }

    this.excluindo = true;
    this.mensagem = null;

    this._privacidadeService.excluirMinhaConta(this.senhaExclusao).pipe(
      takeUntil(this._destroy$)
    ).subscribe({
      next: () => {
        // A conta foi anonimizada e o token deixou de valer.
        this._autenticacaoService.removerSessionLogin();
        this.senhaExclusao = '';
        this.confirmouExclusao = false;
        this.excluindo = false;
        this.mensagem = {
          tipo: TipoMensagem.SUCESSO,
          texto: 'Sua conta foi excluída e seus dados pessoais foram anonimizados.'
        };
        this._cdr.detectChanges();
      },
      error: (erro) => {
        this.mensagem = {
          tipo: TipoMensagem.ERRO,
          texto: mensagemDeErro(erro, ERRO_EXCLUIR_CONTA_DEFAULT)
        };
        this.excluindo = false;
        this._cdr.detectChanges();
      }
    });
  }

  irParaLogin(): void {
    this._router.navigate(['autenticacao']);
  }

  private _validarExclusao(): boolean {
    const erros: { senha?: string; confirmacao?: string } = {};

    if (!this.senhaExclusao) {
      erros.senha = ERRO_SENHA_EXCLUSAO;
    }
    if (!this.confirmouExclusao) {
      erros.confirmacao = ERRO_CONFIRMACAO_EXCLUSAO;
    }

    this.errosExclusao = erros;
    return Object.keys(erros).length === 0;
  }

  private _baixarArquivo(arquivo: Blob, nome: string): void {
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = nome;
    link.click();
    URL.revokeObjectURL(url);
  }
}
