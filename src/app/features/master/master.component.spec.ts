import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authInterceptor } from '../../core/auth/auth.interceptor';
import { MasterAuthService } from '../../core/auth/master-auth.service';
import { masterGuard } from '../../core/auth/master.guard';
import { NotificacaoService } from '../../shared/notificacao.service';
import { MasterComponent } from './master.component';

describe('MasterComponent', () => {
  const API = 'http://localhost:5002/api/master';
  const loja = (slug: string, suspensaEm: string | null = null) => ({
    id: slug,
    slug,
    nome: slug,
    whatsapp: '5541999990000',
    criadaEm: '2026-12-20T12:00:00Z',
    suspensaEm,
    produtosAtivos: 3,
  });
  let http: HttpTestingController;
  let fixture: ComponentFixture<MasterComponent>;
  let pagina: HTMLElement;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificacaoService, useValue: { erro: vi.fn(), sucesso: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  async function abrir(): Promise<void> {
    TestBed.inject(MasterAuthService).entrar('eu@x.com', 'senha').subscribe();
    http.expectOne(`${API}/auth/login`).flush({ accessToken: 'token', expiresIn: 7200 });
    fixture = TestBed.createComponent(MasterComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    pagina = fixture.nativeElement;
    const lista = http.expectOne(`${API}/tenants`);
    expect(lista.request.headers.get('Authorization')).toBe('Bearer token');
    lista.flush([loja('a'), loja('b', '2026-12-24T12:00:00Z')]);
    fixture.detectChanges();
  }

  const botao = (rotulo: string) =>
    pagina.querySelector<HTMLButtonElement>(`button[aria-label="${rotulo}"]`)!;

  it('suspends a store only after confirmation', async () => {
    await abrir();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    botao('Suspender a').click();
    http.expectNone(`${API}/tenants/a/status`);

    confirmar.mockReturnValue(true);
    botao('Suspender a').click();
    const requisicao = http.expectOne(`${API}/tenants/a/status`);
    expect(requisicao.request.body).toEqual({ ativo: false });
    requisicao.flush(loja('a', '2026-12-24T12:00:00Z'));
    fixture.detectChanges();
    expect(botao('Reativar a')).toBeTruthy();
    expect(pagina.textContent).toContain('2 suspensas');
  });

  it('reactivates a store', async () => {
    await abrir();
    botao('Reativar b').click();
    const requisicao = http.expectOne(`${API}/tenants/b/status`);
    expect(requisicao.request.body).toEqual({ ativo: true });
    requisicao.flush(loja('b'));
    fixture.detectChanges();
    expect(botao('Suspender b')).toBeTruthy();
  });

  it('returns to the login when the session is no longer valid', async () => {
    await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    botao('Reativar b').click();
    http.expectOne(`${API}/tenants/b/status`).flush(null, { status: 403, statusText: 'x' });
    expect(navegar).toHaveBeenCalledWith(['/master/login']);
    expect(TestBed.inject(MasterAuthService).temSessao()).toBe(false);
  });

  it('guards the panel against missing, expired and malformed sessions', () => {
    const guard = () =>
      String(TestBed.runInInjectionContext(() => masterGuard({} as never, {} as never)));
    expect(guard()).toBe('/master/login');
    for (const sessao of ['{', '"x"', JSON.stringify({ accessToken: 't', expiresAt: 1 })]) {
      sessionStorage.setItem('master-session', sessao);
      expect(guard()).toBe('/master/login');
    }
    sessionStorage.setItem(
      'master-session',
      JSON.stringify({ accessToken: 't', expiresAt: Date.now() + 9999 }),
    );
    expect(guard()).toBe('true');
  });
});
