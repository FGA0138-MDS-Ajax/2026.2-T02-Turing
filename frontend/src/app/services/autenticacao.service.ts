
import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from '../config/api.config';
import { LoginInput, LoginResponse } from '../models/autorizacao.model';
import { Usuario, UsuarioCreateRequest } from '../models/usuario.model';

@Injectable({
  providedIn: 'root'
})
export class AutenticacaoService {
  private readonly apiUrl = API_URL;

  constructor(private http: HttpClient) {}

  // Faz login e retorna o token e o perfil do usuario.
  public login(input: LoginInput): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.apiUrl}/auth/login`,
      input
    );
  }

  // Cadastro publico exclusivo para motoristas.
  public cadastrarMotorista(
    dados: UsuarioCreateRequest
  ): Observable<Usuario> {
    return this.http.post<Usuario>(
      `${this.apiUrl}/auth/cadastro`,
      dados
    );
  }

  // Revoga o token de autenticacao.
  public logout(): Observable<HttpResponse<any>> {
    return this.http.post<any>(
      `${this.apiUrl}/auth/logout`,
      {},
      { observe: 'response' }
    );
  }

  // Esqueci minha senha: pede o link de redefinicao por e-mail.
  // A API responde igual exista ou nao a conta.
  public solicitarRedefinicaoSenha(email: string): Observable<{ detail: string }> {
    return this.http.post<{ detail: string }>(
      `${this.apiUrl}/auth/esqueci-senha`,
      { email }
    );
  }

  // Confere se o link recebido por e-mail ainda vale.
  public validarLinkRedefinicao(token: string): Observable<{ valido: boolean }> {
    return this.http.post<{ valido: boolean }>(
      `${this.apiUrl}/auth/redefinir-senha/validar`,
      { token }
    );
  }

  // Grava a nova senha usando o token do link.
  public redefinirSenha(token: string, novaSenha: string): Observable<HttpResponse<any>> {
    return this.http.post<any>(
      `${this.apiUrl}/auth/redefinir-senha`,
      { token, nova_senha: novaSenha },
      { observe: 'response' }
    );
  }

  // Remove as informacoes de login armazenadas no navegador.
  public removerSessionLogin(): void {
    sessionStorage.removeItem('BearerToken');
    sessionStorage.removeItem('TipoUsuario');
  }
}