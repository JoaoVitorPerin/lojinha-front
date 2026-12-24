import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { TenantService } from '../../core/tenant/tenant.service';
import { NotificacaoService } from '../../shared/notificacao.service';
import { AdminComponent } from './admin.component';

describe('AdminComponent', () => {
  const API = 'http://localhost:5002/api/tenants/padaria-do-ze';
  const lojaApi = {
    id: 'a3c1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    logoUrl: null,
    faviconUrl: null,
    whatsapp: '5541992798645',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const notificacoes = { sucesso: vi.fn(), erro: vi.fn() };
  let fixture: ComponentFixture<AdminComponent>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    notificacoes.sucesso.mockReset();
    notificacoes.erro.mockReset();
    sessionStorage.setItem(
      'admin-session:padaria-do-ze',
      JSON.stringify({
        accessToken: 'token-admin',
        refreshToken: 'refresh-admin',
        expiresAt: Date.now() + 600_000,
        tokenType: 'Bearer',
        user: { id: 'u1', email: 'dona@example.com' },
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificacaoService, useValue: notificacoes },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(TenantService).carregar('padaria-do-ze').subscribe();
    http.expectOne(API).flush(lojaApi);
    fixture = TestBed.createComponent(AdminComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function carregarFormulario(): void {
    http.expectOne(`${API}/admin/store`).flush(lojaApi);
    fixture.detectChanges();
  }

  function preencher(id: string, valor: string): void {
    const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function submeter(): void {
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  it('saves the store and reflects it in the active tenant, keeping the catalog id', () => {
    carregarFormulario();
    preencher('nome', ' Padaria Nova ');
    preencher('whatsapp', '(41) 98888-7777');
    submeter();

    const requisicao = http.expectOne(`${API}/admin/store`);
    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.headers.get('Authorization')).toBe('Bearer token-admin');
    expect(requisicao.request.body).toEqual({
      nome: 'Padaria Nova',
      whatsapp: '5541988887777',
      logoUrl: null,
      faviconUrl: null,
      tema: lojaApi.tema,
    });
    requisicao.flush({ ...lojaApi, nome: 'Padaria Nova' });

    expect(TestBed.inject(TenantService).loja()).toMatchObject({ id: '1', nome: 'Padaria Nova' });
    expect(notificacoes.sucesso).toHaveBeenCalled();
  });

  it.each([
    ['whatsapp', '123'],
    ['logo', 'javascript:alert(1)'],
    ['logo', '//exemplo.com/logo.png'],
    ['nome', '   '],
  ])('does not save when %s is "%s"', (campo, valor) => {
    carregarFormulario();
    preencher(campo, valor);
    submeter();

    http.expectNone(`${API}/admin/store`);
    expect(fixture.nativeElement.querySelector('small.erro')).toBeTruthy();
  });

  it('ends the session when the account no longer manages the store', () => {
    http
      .expectOne(`${API}/admin/store`)
      .flush(null, { status: 403, statusText: 'Forbidden' });

    expect(sessionStorage.getItem('admin-session:padaria-do-ze')).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/', 'padaria-do-ze', 'admin', 'login']);
  });
});
