import { HttpClient, HttpHeaders } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable, catchError, finalize, map, of } from 'rxjs';
import { API_BASE_URL } from './auth.service';

const CHAVE_SESSAO = 'master-session';

interface SessaoMaster {
  accessToken: string;
  expiresAt: number;
}

/** Sessão de quem administra a plataforma. Não pertence a nenhuma loja e não é renovada. */
@Injectable({ providedIn: 'root' })
export class MasterAuthService {
  private readonly http = inject(HttpClient);
  private readonly urlAuth = `${inject(API_BASE_URL)}/master/auth`;
  private readonly noNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  entrar(email: string, password: string): Observable<void> {
    return this.http.post<unknown>(`${this.urlAuth}/login`, { email, password }).pipe(
      map((resposta) => {
        const { accessToken, expiresIn } = (resposta ?? {}) as Record<string, unknown>;
        if (typeof accessToken !== 'string' || !accessToken || typeof expiresIn !== 'number') {
          throw new Error('A API retornou uma sessão em um formato inválido.');
        }
        const sessao: SessaoMaster = { accessToken, expiresAt: Date.now() + expiresIn * 1000 };
        sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
      }),
    );
  }

  temSessao(): boolean {
    return this.token() !== null;
  }

  cabecalhos(): HttpHeaders {
    const token = this.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  /** Encerra a sessão no servidor e a remove do navegador mesmo se a API falhar. */
  encerrar(): Observable<void> {
    return this.http.post(`${this.urlAuth}/logout`, null, { headers: this.cabecalhos() }).pipe(
      map(() => undefined),
      catchError((erro: unknown) => {
        console.error('Não foi possível encerrar a sessão master na API.', erro);
        return of(undefined);
      }),
      finalize(() => this.esquecer()),
    );
  }

  esquecer(): void {
    sessionStorage.removeItem(CHAVE_SESSAO);
  }

  private token(): string | null {
    if (!this.noNavegador) return null;
    try {
      const sessao = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO) ?? 'null') as unknown;
      const { accessToken, expiresAt } = (sessao ?? {}) as Partial<Record<string, unknown>>;
      return typeof accessToken === 'string' &&
        typeof expiresAt === 'number' &&
        expiresAt > Date.now()
        ? accessToken
        : null;
    } catch {
      return null;
    }
  }
}
