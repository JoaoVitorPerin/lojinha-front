import { Injectable } from '@angular/core';
import { Observable, catchError, finalize, map, of } from 'rxjs';
import { AuthService } from './auth.service';

/** Sessão do painel do lojista, separada da sessão de cliente da mesma loja. */
@Injectable({ providedIn: 'root' })
export class AdminAuthService extends AuthService {
  /** Revoga a sessão no servidor e a remove do navegador mesmo se a API falhar. */
  encerrar(tenantSlug: string): Observable<void> {
    return this.http.post(`${this.urlAuth(tenantSlug)}/logout`, null).pipe(
      map(() => undefined),
      catchError((erro: unknown) => {
        console.error('Não foi possível revogar a sessão do painel na API.', erro);
        return of(undefined);
      }),
      finalize(() => this.sair(tenantSlug)),
    );
  }

  protected override urlAuth(tenantSlug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(tenantSlug)}/admin/auth`;
  }

  protected override chaveSessao(tenantSlug: string): string {
    return `admin-session:${tenantSlug}`;
  }
}
