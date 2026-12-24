import { Component, input, output, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto } from '../../../models/produto.model';
import { BeneficiosLojaComponent } from '../../../shared/beneficios-loja/beneficios-loja.component';
import { CarouselBannerComponent } from '../../../shared/carousel-banner/carousel-banner.component';
import { CarouselProdutoComponent } from '../../../shared/carousel-produto/carousel-produto.component';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { ListaProdutos } from './lista-produtos';

@Component({ selector: 'app-header', template: '' })
class HeaderFalso {
  readonly buscaChange = output<string>();
}

@Component({
  selector: 'app-carousel-produto',
  template: '{{ titulo() }}: @for (p of produtos(); track p.id) {{{ p.nome }} }',
})
class CarrosselFalso {
  readonly titulo = input('');
  readonly produtos = input.required<Produto[]>();
}

describe('ListaProdutos', () => {
  const API = 'http://localhost:5002/api/tenants/loja';
  const produto = (id: string, precoDescontoCentavos: number | null = null) => ({
    id,
    lojaId: 'l1',
    nome: id,
    precoCentavos: 100,
    precoDescontoCentavos,
    ativo: true,
  });
  let fixture: ComponentFixture<ListaProdutos>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TenantService, useValue: { loja: signal({ slug: 'loja' }) } },
        { provide: NotificacaoService, useValue: { erro: vi.fn() } },
      ],
    });
    TestBed.overrideComponent(ListaProdutos, {
      remove: { imports: [HeaderComponent, CarouselProdutoComponent] },
      add: { imports: [HeaderFalso, CarrosselFalso] },
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ListaProdutos);
    fixture.detectChanges();
    http.expectOne(`${API}/products`).flush([produto('a'), produto('b', 50), produto('c')]);
  });

  afterEach(() => http.verify());

  function carrosseis(): string[] {
    fixture.detectChanges();
    return [...fixture.nativeElement.querySelectorAll('app-carousel-produto')].map((item) =>
      item.textContent.trim().replace(/\s+/g, ' '),
    );
  }

  const pagina = {
    beneficios: [{ icone: 'pi-truck', titulo: 'Entrega', subtitulo: null }],
    banners: [],
    carrosseis: [
      { titulo: 'Favoritos', tipo: 'selecionados', produtoIds: ['c', 'desativado', 'a'] },
      { titulo: 'Só desativados', tipo: 'selecionados', produtoIds: ['desativado'] },
      { titulo: 'Ofertas', tipo: 'ofertas', produtoIds: [] },
      { titulo: 'Novos', tipo: 'novidades', produtoIds: [] },
    ],
  };

  it('shows what the store configured, in order, and skips empty carousels', () => {
    http.expectOne(`${API}/home`).flush(pagina);
    expect(carrosseis()).toEqual(['Favoritos: c a', 'Ofertas: b', 'Novos: a b c']);
    expect(
      fixture.debugElement.query((no) => no.componentInstance instanceof BeneficiosLojaComponent),
    ).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.pi.pi-truck')).toBeTruthy();
    expect(
      fixture.debugElement.query((no) => no.componentInstance instanceof CarouselBannerComponent),
    ).toBeNull();
  });

  it('searches the whole store, not only the products in carousels', () => {
    http.expectOne(`${API}/home`).flush({ ...pagina, carrosseis: [pagina.carrosseis[0]] });
    fixture.detectChanges();
    fixture.debugElement
      .query((no) => no.name === 'app-header')
      .triggerEventHandler('buscaChange', 'b');
    expect(carrosseis()).toEqual(['Resultados da busca: b']);
  });

  it.each([
    ['fails', null, 500],
    ['has an unknown format', { beneficios: [], banners: [], carrosseis: [{ tipo: 'x' }] }, 200],
  ])('still sells the products when the home %s', (_caso, corpo, status) => {
    http.expectOne(`${API}/home`).flush(corpo, { status, statusText: 'x' });
    expect(carrosseis()).toEqual(['Novos produtos: a b c']);
  });
});
