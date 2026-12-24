import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminCategoriasComponent } from './admin-categorias.component';

describe('AdminCategoriasComponent', () => {
  const LOJA = 'http://localhost:5002/api/tenants/padaria-do-ze';
  const ADMIN = `${LOJA}/admin/categories`;
  // Seis categorias; as cinco primeiras já estão no menu.
  const categorias = ['a', 'b', 'c', 'd', 'e', 'f'].map((letra, indice) => ({
    id: letra,
    nome: `Categoria ${letra}`,
    slug: `categoria-${letra}`,
    posicaoMenu: indice < 5 ? indice + 1 : null,
  }));
  const erro = vi.fn();
  let fixture: ComponentFixture<AdminCategoriasComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  beforeEach(async () => {
    erro.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TenantService, useValue: { slug: signal('padaria-do-ze') } },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn(), erro } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminCategoriasComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectOne(`${LOJA}/categories`).flush(categorias);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  const marcacoes = (): HTMLInputElement[] => [
    ...elemento.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  const criar = (nome: string): void => {
    const campo = elemento.querySelector('#nome-categoria') as HTMLInputElement;
    campo.value = nome;
    campo.dispatchEvent(new Event('input'));
    elemento.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  it('blocks a sixth menu category and frees the slot when one is removed', () => {
    expect(marcacoes().map(({ disabled }) => disabled)).toEqual([
      false, false, false, false, false, true,
    ]);

    marcacoes()[1].click();
    const requisicao = http.expectOne(`${ADMIN}/menu`);
    expect(requisicao.request.body).toEqual({ categoriaIds: ['a', 'c', 'd', 'e'] });
    requisicao.flush(categorias.map((c) => (c.id === 'b' ? { ...c, posicaoMenu: null } : c)));
    fixture.detectChanges();

    expect(marcacoes()[1].checked).toBe(false);
    marcacoes()[5].click();
    const inclusao = http.expectOne(`${ADMIN}/menu`);
    expect(inclusao.request.body).toEqual({ categoriaIds: ['a', 'c', 'd', 'e', 'f'] });
    inclusao.flush(categorias);
  });

  it('keeps the previous selection when the API refuses the menu', () => {
    marcacoes()[0].click();
    http.expectOne(`${ADMIN}/menu`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(marcacoes()[0].checked).toBe(true);
    expect(erro).toHaveBeenCalled();
  });

  it('creates a category and rejects names without letters or numbers', () => {
    criar(' !!! ');
    http.expectNone(ADMIN);
    expect(elemento.querySelector('small.erro')).toBeTruthy();

    criar(' Água ');
    const requisicao = http.expectOne(ADMIN);
    expect(requisicao.request.body).toEqual({ nome: 'Água' });
    requisicao.flush({ id: 'g', nome: 'Água', slug: 'agua', posicaoMenu: null });
    fixture.detectChanges();
    expect(elemento.querySelector('li strong')?.textContent).toBe('Água');

    elemento.querySelector('#nome-categoria')!.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(elemento.querySelector('small.erro')).toBeNull();
  });

  it('deletes only after confirmation', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const excluir = elemento.querySelector<HTMLButtonElement>('[aria-label^="Excluir"]')!;
    excluir.click();
    http.expectNone(`${ADMIN}/a`);

    confirmar.mockReturnValue(true);
    excluir.click();
    http.expectOne(`${ADMIN}/a`).flush(null);
    fixture.detectChanges();
    expect(marcacoes()).toHaveLength(5);
  });
});
