import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { AutenticacaoService } from '../../services/autenticacao.service';
import { mensagemDeErro } from '../../shared/erro.util';
import { validarSenhaUsuario } from '../../shared/validacaoUsuario.util';
import { ERRO_REDEFINIR_SENHA_DEFAULT, Mensagem, TipoMensagem } from '../../models/mensagem.model';

export type EstadoRedefinicao = 'validando' | 'formulario' | 'invalido' | 'concluido';

export const ERRO_CONFIRMACAO_SENHA = 'As senhas não são iguais.';

// Tela aberta pelo link do e-mail de "Esqueci minha senha":
// /redefinir-senha?token=...
@Component({
  selector: 'app-redefinir-senha',
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './redefinir-senha.component.html',
  styleUrls: [
    '../../shared/painel-base.css',
    '../autenticacao/autenticacao.component.css',
    './redefinir-senha.component.css'
  ]
})
export class RedefinirSenhaComponent implements OnInit, OnDestroy {
  public estado: EstadoRedefinicao = 'validando';
  public mensagem: Mensagem | null = null;

  public novaSenha = '';
  public confirmarSenha = '';
  public erros: { novaSenha?: string; confirmarSenha?: string } = {};
  public salvando = false;

  private _token = '';
  private readonly _destroy$ = new Subject<void>();

  constructor(
    private _cdr: ChangeDetectorRef,
    private _route: ActivatedRoute,
    private _router: Router,
    private _autenticacaoService: AutenticacaoService
  ) {}

  ngOnInit(): void {
    this._token = this._route.snapshot.queryParamMap.get('token') || '';

    if (!this._token) {
      this.estado = 'invalido';
      return;
    }

    // Tira o token da barra de endereco e do historico do navegador.
    this._router.navigate([], { queryParams: {}, replaceUrl: true });

    this._autenticacaoService.validarLinkRedefinicao(this._token).pipe(
      takeUntil(this._destroy$)
    ).subscribe({
      next: () => {
        this.estado = 'formulario';
        this._cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this._tratarErro(erro);
      }
    });
  }

  ngOnDestroy(): void {
    this._destroy$.next();
    this._destroy$.complete();
  }

  salvarNovaSenha(): void {
    if (this.salvando || !this._validar()) {
      return;
    }

    this.salvando = true;
    this.mensagem = null;

    this._autenticacaoService.redefinirSenha(this._token, this.novaSenha).pipe(
      takeUntil(this._destroy$)
    ).subscribe({
      next: () => {
        // Sessoes antigas foram encerradas no servidor.
        this._autenticacaoService.removerSessionLogin();
        this.novaSenha = '';
        this.confirmarSenha = '';
        this.salvando = false;
        this.estado = 'concluido';
        this._cdr.detectChanges();
      },
      error: (erro: HttpErrorResponse) => {
        this.salvando = false;
        this._tratarErro(erro);
      }
    });
  }

  irParaLogin(): void {
    this._router.navigate(['autenticacao']);
  }

  private _validar(): boolean {
    const erros: { novaSenha?: string; confirmarSenha?: string } = {};

    const erroSenha = validarSenhaUsuario(this.novaSenha);
    if (erroSenha) {
      erros.novaSenha = erroSenha;
    }
    if (this.confirmarSenha !== this.novaSenha) {
      erros.confirmarSenha = ERRO_CONFIRMACAO_SENHA;
    }

    this.erros = erros;
    return Object.keys(erros).length === 0;
  }

  private _tratarErro(erro: HttpErrorResponse): void {
    // 400 = link invalido, usado ou expirado.
    if (erro?.status === 400) {
      this.estado = 'invalido';
      this.mensagem = null;
    } else {
      if (this.estado === 'validando') {
        this.estado = 'invalido';
      }
      this.mensagem = {
        tipo: TipoMensagem.ERRO,
        texto: mensagemDeErro(erro, ERRO_REDEFINIR_SENHA_DEFAULT)
      };
    }
    this._cdr.detectChanges();
  }
}
