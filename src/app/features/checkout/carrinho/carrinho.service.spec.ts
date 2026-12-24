import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto, TamanhoProduto } from '../../../models/produto.model';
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

  describe('clothing sizes', () => {
    const vestido: Produto = {
      id: 'v1',
      lojaId: 'loja-1',
      nome: 'Vestido',
      precoCentavos: 1000,
      isVestuario: true,
      ativo: true,
    };
    const resumo = () =>
      carrinho.itens().map((item) => [item.tamanho, item.quantidade, item.disponivel]);

    it('keeps each size as its own item and limits it to the stock', () => {
      expect(carrinho.adicionar(vestido, { nome: 'P', quantidade: 2 })).toBe(true);
      expect(carrinho.adicionar(vestido, { nome: 'M', quantidade: 5 })).toBe(true);
      expect(carrinho.adicionar(vestido, { nome: 'P', quantidade: 2 })).toBe(false);

      carrinho.alterarQuantidade('v1', 9, 'P');
      expect(resumo()).toEqual([['P', 2, 2], ['M', 1, 5]]);

      carrinho.remover('v1', 'P');
      expect(resumo()).toEqual([['M', 1, 5]]);
    });

    it('reduces quantities and marks what is no longer available', () => {
      const pao: Produto = { ...vestido, id: 'p1', isVestuario: false };
      carrinho.adicionar(vestido, { nome: 'P', quantidade: 5 });
      carrinho.alterarQuantidade('v1', 5, 'P');
      carrinho.adicionar(vestido, { nome: 'M', quantidade: 5 });
      carrinho.adicionar(pao);
      const consultados = new Set(['v1', 'p1']);

      const naLoja = (tamanhos: TamanhoProduto[], precoCentavos = 1000, isVestuario = true) => ({
        precoCentavos,
        isVestuario,
        tamanhos,
      });
      expect(
        carrinho.atualizarProdutos(
          consultados,
          new Map([
            ['v1', naLoja([{ nome: 'P', quantidade: 3 }])],
            ['p1', naLoja([], 1500, false)],
          ]),
        ),
      ).toBe(true);
      expect(carrinho.itens()[2].precoCentavos).toBe(1500);
      expect(resumo()).toEqual([['P', 3, 3], ['M', 1, 0], [undefined, 1, undefined]]);
      expect(carrinho.temIndisponivel()).toBe(true);

      carrinho.remover('v1', 'M');
      expect(carrinho.temIndisponivel()).toBe(false);
      // Produto que virou vestuário depois de entrar no carrinho sem tamanho.
      carrinho.atualizarProdutos(
        consultados,
        new Map([['p1', naLoja([{ nome: 'P', quantidade: 3 }])]]),
      );
      expect(resumo()).toEqual([['P', 3, 0], [undefined, 1, 0]]);
    });
  });

  it('limits a common product to its stock and lifts the limit when the store stops controlling it', () => {
    const bolsa: Produto = {
      id: 'b1',
      lojaId: 'loja-1',
      nome: 'Bolsa',
      precoCentavos: 1000,
      estoque: 3,
      ativo: true,
    };
    const naLoja = { precoCentavos: 1000, isVestuario: false, tamanhos: [] };
    const consultados = new Set(['b1']);
    carrinho.adicionar(bolsa);
    carrinho.alterarQuantidade('b1', 9);
    expect(carrinho.itens()[0].quantidade).toBe(3);

    expect(carrinho.atualizarProdutos(consultados, new Map([['b1', { ...naLoja, estoque: 2 }]]))).toBe(true);
    expect(carrinho.itens()[0].quantidade).toBe(2);
    carrinho.atualizarProdutos(consultados, new Map([['b1', { ...naLoja, estoque: 0 }]]));
    expect(carrinho.temIndisponivel()).toBe(true);
    carrinho.atualizarProdutos(consultados, new Map([['b1', naLoja]]));
    expect(carrinho.temIndisponivel()).toBe(false);
    carrinho.alterarQuantidade('b1', 9);
    expect(carrinho.itens()[0].quantidade).toBe(9);
  });
});
