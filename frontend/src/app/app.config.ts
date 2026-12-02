import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import {  HttpHandlerFn, HttpInterceptorFn, HttpRequest, provideHttpClient, withInterceptors, withInterceptorsFromDi } from '@angular/common/http';

import { routes } from './app.routes';
import { API_URL } from './config/api.config';

export const LogInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  console.log('Logged Request =>', req.url, req.method, req.headers, req.body);

  return next(req);
}

export const TokenInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  // C08.1: o token so vai para a API do OpenRoute, nunca para servicos externos.
  if (!req.url.startsWith(API_URL)) {
    return next(req);
  }

  const reqClonada = req.clone({
    setHeaders: {
      'Authorization': sessionStorage.getItem("BearerToken") || ''
    }
  });

  return next(reqClonada);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([
        TokenInterceptor,
        //LogInterceptor
      ]),
      withInterceptorsFromDi()
    )
  ]
};
