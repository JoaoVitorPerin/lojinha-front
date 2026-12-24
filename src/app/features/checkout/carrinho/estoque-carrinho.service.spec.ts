import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Produto } from '../../../models/produto.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from './carrinho.service';
import { EstoqueCarrinhoService } from './estoque-carrinho.service';

describe('EstoqueCarrinhoService', () => {
  const vestido: Produto = {
    id: 'v1',
    lojaId: 'l1',
    nome: 'Vestido',
    precoCentavos: 100,
    isVestuario: true,
    ativo: true,
  };
  const aviso = vi.fn();
  let http: HttpTestingController;
  let carrinho: CarrinhoService;

  beforeEach(() => {
    localStorage.clear();
    aviso.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TenantService, useValue: { slug: signal('moda-bella') } },
        { provide: NotificacaoService, useValue: { aviso } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    carrinho = TestBed.inject(CarrinhoService);
    TestBed.tick();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  function conferir() {
    TestBed.inject(EstoqueCarrinhoService).conferir();
    return http.expectOne(
      'http://localhost:5002/api/tenants/moda-bella/products/cart?ids=v1',
    );
  }

  it('does not call the API for an empty cart', () => {
    TestBed.inject(EstoqueCarrinhoService).conferir();
  });

  it('asks once per product and warns when a quantity was reduced', () => {
    carrinho.adicionar(vestido, { nome: 'P', quantidade: 5 });
    carrinho.adicionar(vestido, { nome: 'M', quantidade: 5 });
    carrinho.alterarQuantidade('v1', 4, 'P');
    conferir().flush([
      { produtoId: 'v1', precoCentavos: 100, isVestuario: true, tamanhos: [{ nome: 'P', quantidade: 2 }, { nome: 'M', quantidade: 1 }] },
    ]);

    expect(carrinho.itens().map(({ quantidade }) => quantidade)).toEqual([2, 1]);
    expect(aviso).toHaveBeenCalledTimes(1);
  });

  it('keeps the cart as it is when the API fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    carrinho.adicionar(vestido, { nome: 'P', quantidade: 5 });
    conferir().flush(null, { status: 500, statusText: 'Erro' });
    expect(carrinho.temIndisponivel()).toBe(false);
  });
});
