import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto } from '../../../models/produto.model';
import { CarrinhoService } from './carrinho.service';

describe('CarrinhoService', () => {
  let carrinho: CarrinhoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: TenantService, useValue: { slug: signal('') } },
      ],
    });
    carrinho = TestBed.inject(CarrinhoService);
    TestBed.tick();
  });

  it('uses the discounted price when adding a product to the cart', () => {
    const produto: Produto = {
      id: 'produto-1',
      lojaId: 'loja-1',
      nome: 'Produto de teste',
      precoCentavos: 1000,
      precoDescontoCentavos: 800,
      ativo: true,
    };

    carrinho.adicionar(produto);

    expect(carrinho.itens()[0].precoCentavos).toBe(800);
  });

  it('does not increase an existing item when adding it again', () => {
    const produto: Produto = {
      id: 'produto-1',
      lojaId: 'loja-1',
      nome: 'Produto de teste',
      precoCentavos: 1000,
      ativo: true,
    };

    expect(carrinho.adicionar(produto)).toBe(true);
    expect(carrinho.adicionar(produto)).toBe(false);
    expect(carrinho.itens()[0].quantidade).toBe(1);

    carrinho.alterarQuantidade(produto.id, 4);
    expect(carrinho.adicionar(produto)).toBe(false);
    expect(carrinho.itens()[0].quantidade).toBe(4);
  });
});
