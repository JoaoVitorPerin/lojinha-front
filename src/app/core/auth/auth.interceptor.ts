import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_BASE_URL, AuthService } from './auth.service';

function contextoApi(url: string, apiBaseUrl: string): { tenantSlug: string; authRoute: boolean } | null {
  try {
    const requisicao = new URL(url, apiBaseUrl);
    const api = new URL(apiBaseUrl);
    const basePath = api.pathname.replace(/\/$/, '');
    if (requisicao.origin !== api.origin || !requisicao.pathname.startsWith(`${basePath}/`)) {
      return null;
    }

    const caminho = requisicao.pathname.slice(basePath.length);
    const tenantMatch = caminho.match(/^\/tenants\/([^/]+)(?:\/|$)/);
    if (!tenantMatch) return null;

    return {
      tenantSlug: decodeURIComponent(tenantMatch[1]),
      authRoute: /\/auth\/(?:login|register|refresh)(?:\/|$)/.test(caminho),
    };
  } catch {
    return null;
  }
}

export const authInterceptor: HttpInterceptorFn = (requisicao, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  const contexto = contextoApi(requisicao.url, apiBaseUrl);
  if (!contexto || contexto.authRoute) return next(requisicao);

  const auth = inject(AuthService);
  return auth.sessaoValida(contexto.tenantSlug).pipe(
    switchMap((sessao) => {
      if (!sessao) return next(requisicao);

      const autenticada = requisicao.clone({
        setHeaders: {
          Authorization: `${sessao.tokenType} ${sessao.accessToken}`,
        },
      });

      return next(autenticada).pipe(
        catchError((erro: unknown) => {
          if (!(erro instanceof HttpErrorResponse) || erro.status !== 401) {
            return throwError(() => erro);
          }

          return auth.atualizarToken(contexto.tenantSlug).pipe(
            switchMap((sessao) =>
              next(
                requisicao.clone({
                  setHeaders: {
                    Authorization: `${sessao.tokenType} ${sessao.accessToken}`,
                  },
                }),
              ),
            ),
          );
        }),
      );
    }),
  );
};
