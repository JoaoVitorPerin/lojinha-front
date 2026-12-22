import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL, AuthResponse, AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let client: HttpClient;

  const resposta: AuthResponse = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 3600,
    tokenType: 'bearer',
    user: { id: 'usuario-1', email: 'cliente@example.com' },
    emailConfirmationRequired: false,
  };

  beforeEach(() => {
    sessionStorage.removeItem('auth-session:padaria-do-ze');
    sessionStorage.removeItem('auth-session:moda-bella');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:5002/api' },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.removeItem('auth-session:padaria-do-ze');
    sessionStorage.removeItem('auth-session:moda-bella');
  });

  it('posts the registration fields and stores its tokens for the current browser session', () => {
    let response: AuthResponse | undefined;
    service.registrar('padaria-do-ze', {
      name: 'João da Silva',
      cpf: '52998224725',
      email: 'joao@example.com',
      phone: '41999999999',
      password: 'senha-segura',
    }).subscribe((value) => (response = value));

    const request = http.expectOne(
      'http://localhost:5002/api/tenants/padaria-do-ze/auth/register',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'João da Silva',
      cpf: '52998224725',
      email: 'joao@example.com',
      phone: '41999999999',
      password: 'senha-segura',
    });

    request.flush(resposta);

    expect(response).toEqual(resposta);
    expect(service.sessaoDoTenant('padaria-do-ze')?.accessToken).toBe('access-token');
    expect(service.sessaoDoTenant('padaria-do-ze')?.refreshToken).toBe('refresh-token');
  });

  it('posts login credentials and stores the tokens for the current browser session', () => {
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe();

    const request = http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login');
    expect(request.request.body).toEqual({
      email: 'joao@example.com',
      password: 'senha-segura',
    });
    request.flush(resposta);

    expect(service.temSessao('padaria-do-ze')).toBe(true);
    expect(sessionStorage.getItem('auth-session:padaria-do-ze')).toContain('refresh-token');
  });

  it('accepts nullable optional profile values returned by the API', () => {
    let response: AuthResponse | undefined;
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe((value) => (response = value));

    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login').flush({
      ...resposta,
      user: {
        ...resposta.user,
        cpf: null,
        codigoIndicacao: null,
      },
    });

    expect(response?.user.id).toBe('usuario-1');
    expect(service.usuarioDoTenant('padaria-do-ze')?.codigoIndicacao).toBeNull();
  });

  it('updates the user object inside the tenant session', () => {
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe();
    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login').flush(resposta);

    service.atualizarUsuario('padaria-do-ze', {
      ...resposta.user,
      name: 'João da Silva',
      phone: '41999999999',
    });

    expect(service.usuarioDoTenant('padaria-do-ze')).toMatchObject({
      id: 'usuario-1',
      name: 'João da Silva',
      phone: '41999999999',
    });
    expect(JSON.parse(sessionStorage.getItem('auth-session:padaria-do-ze')!).user.name).toBe(
      'João da Silva',
    );
  });

  it('renews and replaces both tokens using the tenant refresh endpoint', () => {
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe();
    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login').flush(resposta);

    let refreshedAccessToken = '';
    service.atualizarToken('padaria-do-ze')
      .subscribe((sessao) => (refreshedAccessToken = sessao.accessToken));

    const refresh = http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh-token' });
    refresh.flush({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      expiresIn: 3600,
      tokenType: 'bearer',
    });

    expect(refreshedAccessToken).toBe('new-access-token');
    expect(service.sessaoDoTenant('padaria-do-ze')?.refreshToken).toBe('new-refresh-token');
  });

  it('attaches the access token and refreshes once after an unauthorized response', () => {
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe();
    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login').flush(resposta);

    let result: unknown;
    client.get('http://localhost:5002/api/tenants/padaria-do-ze/me')
      .subscribe((value) => (result = value));
    const initialRequest = http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/me');
    expect(initialRequest.request.headers.get('Authorization')).toBe('bearer access-token');
    initialRequest.flush({}, { status: 401, statusText: 'Unauthorized' });

    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/refresh').flush({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      expiresIn: 3600,
      tokenType: 'bearer',
    });
    const retriedRequest = http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/me');
    expect(retriedRequest.request.headers.get('Authorization')).toBe('bearer new-access-token');
    retriedRequest.flush({ id: 'pedido-1' });

    expect(result).toEqual({ id: 'pedido-1' });
  });

  it('sends only the active tenant session token to tenant address routes', () => {
    service.entrar('padaria-do-ze', {
      email: 'joao@example.com',
      password: 'senha-segura',
    }).subscribe();
    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/auth/login').flush(resposta);

    client.get('http://localhost:5002/api/tenants/padaria-do-ze/me/addresses').subscribe();
    const activeTenantRequest = http.expectOne(
      'http://localhost:5002/api/tenants/padaria-do-ze/me/addresses',
    );
    expect(activeTenantRequest.request.headers.get('Authorization')).toBe('bearer access-token');
    activeTenantRequest.flush([]);

    client.get('http://localhost:5002/api/tenants/moda-bella/me/addresses').subscribe();
    const otherTenantRequest = http.expectOne(
      'http://localhost:5002/api/tenants/moda-bella/me/addresses',
    );
    expect(otherTenantRequest.request.headers.has('Authorization')).toBe(false);
    otherTenantRequest.flush([]);
  });
});
