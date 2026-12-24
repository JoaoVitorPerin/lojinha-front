import { Component, input, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto } from '../../../models/produto.model';
import { CardProdutoComponent } from '../../../shared/card-produto/card-produto.component';
import { HeaderComponent } from '../../../shared/header/header.component';
import { BuscaComponent } from './busca.component';

@Component({ selector: 'app-header', template: '' })
class HeaderFalso {
  readonly termoBusca = input('');
}

@Component({ selector: 'app-card-produto', template: '{{ produto().nome }}' })
class CardFalso {
  readonly produto = input.required<Produto>();
}

describe('BuscaComponent', () => {
  const API = 'http://localhost:5002/api/tenants/loja/products/search';
  const parametros = new BehaviorSubject(convertToParamMap({}));
  let fixture: ComponentFixture<BuscaComponent>;
  let http: HttpTestingController;
  const item = (nome: string) => ({ id: nome, lojaId: 'l1', nome, precoCentavos: 100, ativo: true });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: parametros } },
        {
          provide: TenantService,
          useValue: { slug: signal('loja'), loja: signal({ slug: 'loja' }) },
        },
      ],
    }).overrideComponent(BuscaComponent, {
      remove: { imports: [HeaderComponent, CardProdutoComponent] },
      add: { imports: [HeaderFalso, CardFalso] },
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir(q: string, pagina?: string): string {
    parametros.next(convertToParamMap({ q, ...(pagina && { pagina }) }));
    fixture ??= TestBed.createComponent(BuscaComponent);
    fixture.detectChanges();
    return texto();
  }

  function texto(): string {
    fixture.detectChanges();
    return fixture.nativeElement.textContent;
  }

  beforeEach(() => (fixture = undefined!));

  const responder = (termo: string, pagina: number, corpo: object | null, status = 200) =>
    http
      .expectOne(`${API}?q=${termo}&pagina=${pagina}&tamanho=24`)
      .flush(corpo, { status, statusText: 'x' });

  it('shows the products and links the other pages', () => {
    expect(abrir('bolo', '2')).toContain('Buscando');
    responder('bolo', 2, { itens: [item('Bolo de cenoura')], total: 60 });
    expect(texto()).toContain('60 produtos encontrados');
    expect(texto()).toContain('Página 2 de 3');
    expect(fixture.nativeElement.querySelector('app-card-produto').textContent).toBe('Bolo de cenoura');
    expect(
      [...fixture.nativeElement.querySelectorAll('.paginacao a')].map((a) => a.getAttribute('href')),
    ).toEqual(['/loja/busca?q=bolo&pagina=1', '/loja/busca?q=bolo&pagina=3']);
  });

  it('follows a new search and treats an invalid page as the first', () => {
    abrir('bolo', '-3');
    responder('bolo', 1, { itens: [item('Bolo')], total: 1 });
    expect(texto()).toContain('1 produto encontrado');
    expect(abrir('suco')).not.toContain('1 produto encontrado');
    responder('suco', 1, { itens: [], total: 0 });
    expect(texto()).toContain('Nenhum produto encontrado');
  });

  it('distinguishes a failure from an empty search', () => {
    abrir('bolo');
    responder('bolo', 1, null, 500);
    expect(texto()).toContain('Não foi possível buscar');
  });

  it('does not call the API without a term', () => {
    expect(abrir(' a ')).toContain('Digite pelo menos 2 letras');
  });
});
