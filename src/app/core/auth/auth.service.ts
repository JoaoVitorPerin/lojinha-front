import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Injectable, InjectionToken, PLATFORM_ID, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  tap,
  throwError,
} from 'rxjs';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'http://localhost:5002/api',
});

export interface CadastroRequest {
  name: string;
  cpf: string;
  email: string;
  phone: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UsuarioAutenticado {
  id: string;
  email: string;
  name?: string | null;
  phone?: string | null;
  cpf?: string | null;
  cpfCnpj?: string | null;
  receberOfertas?: boolean | null;
  codigoIndicacao?: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  user: UsuarioAutenticado;
  emailConfirmationRequired: boolean;
}

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  user?: UsuarioAutenticado;
  emailConfirmationRequired?: boolean;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  tokenType: string;
  user: UsuarioAutenticado;
}

function ehUsuarioAutenticado(valor: unknown): valor is UsuarioAutenticado {
  if (!valor || typeof valor !== 'object') return false;
  const usuario = valor as Record<string, unknown>;
  const ehStringOpcional = (propriedade: string): boolean =>
    usuario[propriedade] === undefined ||
    usuario[propriedade] === null ||
    typeof usuario[propriedade] === 'string';

  return (
    typeof usuario['id'] === 'string' &&
    typeof usuario['email'] === 'string' &&
    usuario['email'].trim().length > 0 &&
    ehStringOpcional('name') &&
    ehStringOpcional('phone') &&
    ehStringOpcional('cpf') &&
    ehStringOpcional('cpfCnpj') &&
    (usuario['receberOfertas'] === undefined ||
      usuario['receberOfertas'] === null ||
      typeof usuario['receberOfertas'] === 'boolean') &&
    ehStringOpcional('codigoIndicacao')
  );
}

function ehTokenResponse(valor: unknown): valor is TokenResponse {
  if (!valor || typeof valor !== 'object') return false;
  const resposta = valor as Record<string, unknown>;

  return (
    typeof resposta['accessToken'] === 'string' &&
    resposta['accessToken'].length > 0 &&
    typeof resposta['refreshToken'] === 'string' &&
    resposta['refreshToken'].length > 0 &&
    typeof resposta['expiresIn'] === 'number' &&
    Number.isFinite(resposta['expiresIn']) &&
    resposta['expiresIn'] > 0 &&
    typeof resposta['tokenType'] === 'string' &&
    resposta['tokenType'].trim().length > 0 &&
    (resposta['user'] === undefined || ehUsuarioAutenticado(resposta['user'])) &&
    (resposta['emailConfirmationRequired'] === undefined ||
      typeof resposta['emailConfirmationRequired'] === 'boolean')
  );
}

function ehAuthResponse(valor: unknown): valor is AuthResponse {
  return (
    ehTokenResponse(valor) &&
    !!valor.user &&
    typeof valor.emailConfirmationRequired === 'boolean'
  );
}

function ehAuthSession(valor: unknown): valor is AuthSession {
  if (!valor || typeof valor !== 'object') return false;
  const sessao = valor as Record<string, unknown>;

  return (
    typeof sessao['accessToken'] === 'string' &&
    sessao['accessToken'].length > 0 &&
    typeof sessao['refreshToken'] === 'string' &&
    sessao['refreshToken'].length > 0 &&
    typeof sessao['expiresAt'] === 'number' &&
    Number.isFinite(sessao['expiresAt']) &&
    typeof sessao['tokenType'] === 'string' &&
    sessao['tokenType'].trim().length > 0 &&
    ehUsuarioAutenticado(sessao['user'])
  );
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  protected readonly http = inject(HttpClient);
  protected readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly sessoes = signal<Record<string, AuthSession>>({});
  private readonly renovacoesEmAndamento = new Map<string, Observable<AuthSession>>();

  registrar(tenantSlug: string, dados: CadastroRequest): Observable<AuthResponse> {
    const url = `${this.urlAuth(tenantSlug)}/register`;

    return this.http.post<unknown>(url, dados).pipe(
      map((resposta) => this.validarRespostaAuth(resposta)),
      tap((resposta) => {
        if (resposta.emailConfirmationRequired) {
          this.limparSessao(tenantSlug);
          return;
        }
        this.salvarSessao(tenantSlug, resposta);
      }),
    );
  }

  entrar(tenantSlug: string, dados: LoginRequest): Observable<AuthResponse> {
    const url = `${this.urlAuth(tenantSlug)}/login`;

    return this.http.post<unknown>(url, dados).pipe(
      map((resposta) => this.validarRespostaAuth(resposta)),
      tap((resposta) => {
        if (resposta.emailConfirmationRequired) {
          this.limparSessao(tenantSlug);
          return;
        }
        this.salvarSessao(tenantSlug, resposta);
      }),
    );
  }

  sessaoDoTenant(tenantSlug: string): AuthSession | null {
    const emMemoria = this.sessoes()[tenantSlug];
    if (emMemoria) return emMemoria;
    if (!isPlatformBrowser(this.platformId)) return null;

    const chave = this.chaveSessao(tenantSlug);
    const bruto = sessionStorage.getItem(chave);
    if (!bruto) return null;

    let valor: unknown;
    try {
      valor = JSON.parse(bruto);
    } catch (erro) {
      sessionStorage.removeItem(chave);
      console.error('A sessão salva está inválida e foi removida.', erro);
      return null;
    }

    if (!ehAuthSession(valor)) {
      sessionStorage.removeItem(chave);
      console.error('A sessão salva possui um formato inválido e foi removida.');
      return null;
    }

    this.sessoes.update((atuais) => ({ ...atuais, [tenantSlug]: valor }));
    return valor;
  }

  usuarioDoTenant(tenantSlug: string): UsuarioAutenticado | null {
    return this.sessaoDoTenant(tenantSlug)?.user ?? null;
  }

  temSessao(tenantSlug: string): boolean {
    return this.sessaoDoTenant(tenantSlug) !== null;
  }

  sessaoValida(tenantSlug: string): Observable<AuthSession | null> {
    let sessao: AuthSession | null;
    try {
      sessao = this.sessaoDoTenant(tenantSlug);
    } catch (erro) {
      return throwError(() => erro);
    }

    if (!sessao) return of(null);
    if (sessao.expiresAt > Date.now() + 30_000) return of(sessao);

    return this.atualizarToken(tenantSlug);
  }

  atualizarToken(tenantSlug: string): Observable<AuthSession> {
    const emAndamento = this.renovacoesEmAndamento.get(tenantSlug);
    if (emAndamento) return emAndamento;

    let sessao: AuthSession | null;
    try {
      sessao = this.sessaoDoTenant(tenantSlug);
    } catch (erro) {
      return throwError(() => erro);
    }

    if (!sessao) {
      return throwError(() => new Error('Não há uma sessão para renovar.'));
    }

    const url = `${this.urlAuth(tenantSlug)}/refresh`;
    const renovacao = this.http
      .post<unknown>(url, { refreshToken: sessao.refreshToken })
      .pipe(
        map((resposta) => this.validarRespostaToken(resposta)),
        tap((resposta) =>
          this.salvarSessao(tenantSlug, resposta, {
            ...sessao.user,
            ...(resposta.user ?? {}),
          }),
        ),
        map(() => {
          const atualizada = this.sessaoDoTenant(tenantSlug);
          if (!atualizada) throw new Error('A sessão renovada não foi encontrada.');
          return atualizada;
        }),
        catchError((erro: unknown) => {
          if (
            erro instanceof HttpErrorResponse &&
            [400, 401, 403].includes(erro.status)
          ) {
            this.limparSessao(tenantSlug);
          }
          return throwError(() => erro);
        }),
        finalize(() => this.renovacoesEmAndamento.delete(tenantSlug)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    this.renovacoesEmAndamento.set(tenantSlug, renovacao);
    return renovacao;
  }

  sair(tenantSlug: string): void {
    this.limparSessao(tenantSlug);
  }

  atualizarUsuario(tenantSlug: string, usuario: UsuarioAutenticado): void {
    const sessao = this.sessaoDoTenant(tenantSlug);
    if (!sessao) throw new Error('Entre na sua conta para atualizar seus dados.');

    const atualizada = { ...sessao, user: usuario };
    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(this.chaveSessao(tenantSlug), JSON.stringify(atualizada));
    }
    this.sessoes.update((atuais) => ({ ...atuais, [tenantSlug]: atualizada }));
  }

  private validarRespostaAuth(valor: unknown): AuthResponse {
    if (!ehAuthResponse(valor)) {
      throw new HttpErrorResponse({
        error: valor,
        status: 502,
        statusText: 'Resposta inválida do serviço de autenticação',
      });
    }
    return valor;
  }

  private validarRespostaToken(valor: unknown): TokenResponse {
    if (!ehTokenResponse(valor)) {
      throw new HttpErrorResponse({
        error: valor,
        status: 502,
        statusText: 'Resposta inválida do serviço de autenticação',
      });
    }
    return valor;
  }

  private salvarSessao(
    tenantSlug: string,
    resposta: TokenResponse,
    usuarioAnterior?: UsuarioAutenticado,
  ): void {
    const usuario = resposta.user ?? usuarioAnterior;
    if (!usuario) throw new Error('A resposta de autenticação não contém os dados do usuário.');

    const sessao: AuthSession = {
      accessToken: resposta.accessToken,
      refreshToken: resposta.refreshToken,
      expiresAt: Date.now() + resposta.expiresIn * 1000,
      tokenType: resposta.tokenType,
      user: usuario,
    };

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.setItem(this.chaveSessao(tenantSlug), JSON.stringify(sessao));
    }
    this.sessoes.update((atuais) => ({ ...atuais, [tenantSlug]: sessao }));
  }

  private limparSessao(tenantSlug: string): void {
    this.sessoes.update((atuais) => {
      const { [tenantSlug]: removida, ...restantes } = atuais;
      return restantes;
    });

    if (isPlatformBrowser(this.platformId)) {
      sessionStorage.removeItem(this.chaveSessao(tenantSlug));
    }
  }

  protected urlAuth(tenantSlug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(tenantSlug)}/auth`;
  }

  protected chaveSessao(tenantSlug: string): string {
    return `auth-session:${tenantSlug}`;
  }
}
