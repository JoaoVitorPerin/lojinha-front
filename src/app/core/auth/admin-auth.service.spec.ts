import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, convertToParamMap } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminAuthService } from './admin-auth.service';
import { adminGuard } from './admin.guard';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('AdminAuthService', () => {
  const API = 'http://localhost:5002/api/tenants/padaria-do-ze';
  let http: HttpTestingController;
  let admin: AdminAuthService;
  let cliente: AuthService;

  const resposta = (token: string) => ({
    accessToken: token,
    refreshToken: `refresh-${token}`,
    expiresIn: 900,
    tokenType: 'Bearer',
    user: { id: 'u1', email: 'dona@example.com' },
    emailConfirmationRequired: false,
  });

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    admin = TestBed.inject(AdminAuthService);
    cliente = TestBed.inject(AuthService);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function entrarNosDois(): void {
    const credenciais = { email: 'dona@example.com', password: 'senha-segura' };
    admin.entrar('padaria-do-ze', credenciais).subscribe();
    http.expectOne(`${API}/admin/auth/login`).flush(resposta('admin'));
    cliente.entrar('padaria-do-ze', credenciais).subscribe();
    http.expectOne(`${API}/auth/login`).flush(resposta('cliente'));
  }

  it('sends each session only to its own routes and none to the public store', () => {
    entrarNosDois();
    const client = TestBed.inject(HttpClient);
    const autorizacao = (url: string): string | null => {
      client.get(url).subscribe();
      const requisicao = http.expectOne(url);
      requisicao.flush({});
      return requisicao.request.headers.get('Authorization');
    };

    expect(autorizacao(`${API}/admin/store`)).toBe('Bearer admin');
    expect(autorizacao(`${API}/me/addresses`)).toBe('Bearer cliente');
    expect(autorizacao(API)).toBeNull();
  });

  it('revokes only the admin session, even when the API fails', () => {
    entrarNosDois();
    admin.encerrar('padaria-do-ze').subscribe();
    http.expectOne(`${API}/admin/auth/logout`).flush(null, { status: 500, statusText: 'Erro' });

    expect(admin.temSessao('padaria-do-ze')).toBe(false);
    expect(cliente.temSessao('padaria-do-ze')).toBe(true);
  });

  it('guards the panel using only the admin session of that store', () => {
    const guard = (loja: string) =>
      TestBed.runInInjectionContext(() =>
        adminGuard(
          { paramMap: convertToParamMap({ loja }) } as ActivatedRouteSnapshot,
          {} as RouterStateSnapshot,
        ),
      );
    entrarNosDois();

    expect(guard('padaria-do-ze')).toBe(true);
    expect((guard('moda-bella') as UrlTree).toString()).toBe('/moda-bella/admin/login');
    admin.sair('padaria-do-ze');
    expect((guard('padaria-do-ze') as UrlTree).toString()).toBe('/padaria-do-ze/admin/login');
  });
});
