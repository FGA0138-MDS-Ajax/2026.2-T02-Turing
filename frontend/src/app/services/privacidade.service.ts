import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_URL } from '../config/api.config';

export interface PoliticaPrivacidade {
  versao: string;
}

// LGPD (C08.1): direitos do titular (art. 18 da Lei 13.709/2018).
@Injectable({
  providedIn: 'root'
})
export class PrivacidadeService {
  private readonly apiUrl = API_URL;

  constructor(private http: HttpClient) {}

  // Versao vigente da politica de privacidade.
  obterPolitica(): Observable<PoliticaPrivacidade> {
    return this.http.get<PoliticaPrivacidade>(`${this.apiUrl}/privacidade/politica`);
  }

  // Acesso e portabilidade: baixa todos os dados do usuario em JSON.
  exportarMeusDados(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/meus-dados`, { responseType: 'blob' });
  }

  // Eliminacao: anonimiza a conta do proprio usuario (exige a senha).
  excluirMinhaConta(senha: string): Observable<HttpResponse<any>> {
    return this.http.delete<any>(`${this.apiUrl}/meus-dados`, {
      body: { senha },
      observe: 'response'
    });
  }
}
