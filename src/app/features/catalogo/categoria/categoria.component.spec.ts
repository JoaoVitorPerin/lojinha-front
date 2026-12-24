import { Component, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto } from '../../../models/produto.model';
import { CardProdutoComponent } from '../../../shared/card-produto/card-produto.component';
import { HeaderComponent } from '../../../shared/header/header.component';
import { CategoriaService } from '../categoria.service';
import { ProdutoService } from '../produto.service';
import { CategoriaComponent } from './categoria.component';

@Component({ selector: 'app-header', template: '' })
class HeaderFalso {
  readonly buscaChange = output<string>();
}

@Component({ selector: 'app-card-produto', template: '{{ produto().nome }}' })
class CardFalso {
  readonly produto = input.required<Produto>();
}

describe('CategoriaComponent', () => {
  const parametros = new BehaviorSubject(convertToParamMap({ categoriaSlug: 'doces' }));
  const listarCategorias = vi.fn();
  let fixture: ComponentFixture<CategoriaComponent>;

  const produto = (nome: string, categoriaId?: string): Produto => ({
    id: nome,
    lojaId: 'l1',
    nome,
    categoriaId,
    precoCentavos: 100,
    ativo: true,
  });

  beforeEach(() => {
    parametros.next(convertToParamMap({ categoriaSlug: 'doces' }));
    listarCategorias.mockReturnValue(
      of([
        { id: 'c1', nome: 'Doces', slug: 'doces' },
        { id: 'c2', nome: 'Bebidas', slug: 'bebidas' },
      ]),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: parametros } },
        {
          provide: TenantService,
          useValue: { slug: signal('loja'), loja: signal({ slug: 'loja', nome: 'Loja' }) },
        },
        { provide: CategoriaService, useValue: { listar: listarCategorias } },
        {
          provide: ProdutoService,
          useValue: {
            listar: () =>
              of([produto('Bolo', 'c1'), produto('Sonho', 'c1'), produto('Suco', 'c2'), produto('Pão')]),
          },
        },
      ],
    }).overrideComponent(CategoriaComponent, {
      remove: { imports: [HeaderComponent, CardProdutoComponent] },
      add: { imports: [HeaderFalso, CardFalso] },
    });
  });

  function abrir(): void {
    fixture = TestBed.createComponent(CategoriaComponent);
    fixture.detectChanges();
    fixture.detectChanges();
  }

  const cards = (): (string | null)[] =>
    [...fixture.nativeElement.querySelectorAll('app-card-produto')].map((card) => card.textContent);

  it('lists only the products of the category and follows the route', () => {
    abrir();
    expect(fixture.nativeElement.querySelector('h1').textContent).toBe('Doces');
    expect(cards()).toEqual(['Bolo', 'Sonho']);

    parametros.next(convertToParamMap({ categoriaSlug: 'bebidas' }));
    fixture.detectChanges();
    expect(cards()).toEqual(['Suco']);
  });

  it('filters by the header search inside the category', () => {
    abrir();
    fixture.debugElement.query((no) => no.name === 'app-header').triggerEventHandler('buscaChange', 'sonho');
    fixture.detectChanges();
    expect(cards()).toEqual(['Sonho']);
  });

  it('distinguishes an unknown category from a loading failure', () => {
    parametros.next(convertToParamMap({ categoriaSlug: 'nao-existe' }));
    abrir();
    expect(fixture.nativeElement.textContent).toContain('Categoria não encontrada');

    listarCategorias.mockReturnValue(throwError(() => new Error('API indisponível')));
    abrir();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível abrir a categoria');
  });
});
