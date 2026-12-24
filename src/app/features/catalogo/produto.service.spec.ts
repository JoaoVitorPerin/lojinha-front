import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Produto } from '../../models/produto.model';
import { NotificacaoService } from '../../shared/notificacao.service';
import { ProdutoService } from './produto.service';

describe('ProdutoService', () => {
  const URL = 'http://localhost:5002/api/tenants/moda-bella/products';
  const erro = vi.fn();
  let http: HttpTestingController;
  let produtos: Produto[] | undefined;

  beforeEach(() => {
    erro.mockReset();
    produtos = undefined;
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NotificacaoService, useValue: { erro } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(ProdutoService)
      .listar('moda-bella')
      .subscribe((valor) => (produtos = valor));
  });

  it('lists the store products and drops empty optional fields', () => {
    http.expectOne(URL).flush([
      {
        id: 'v1',
        lojaId: 'l2',
        nome: 'Vestido',
        descricao: null,
        precoCentavos: 25000,
        precoDescontoCentavos: null,
        imagemUrl: null,
        ativo: true,
      },
    ]);
    expect(produtos).toEqual([
      { id: 'v1', lojaId: 'l2', nome: 'Vestido', precoCentavos: 25000, ativo: true },
    ]);
    expect(erro).not.toHaveBeenCalled();
  });

  it('reads the product images in the received order', () => {
    const imagens = [
      { id: 'i2', url: 'https://x/i2.webp', miniaturaUrl: 'https://x/i2-mini.webp' },
      { id: 'i1', url: 'https://x/i1.webp', miniaturaUrl: 'https://x/i1-mini.webp' },
    ];
    http
      .expectOne(URL)
      .flush([{ id: 'v1', lojaId: 'l2', nome: 'V', precoCentavos: 100, imagens, ativo: true }]);
    expect(produtos?.[0].imagens).toEqual(imagens);
  });

  it.each([
    ['the API fails', null, 500],
    ['a price is not an integer', [{ id: 'v', lojaId: 'l', nome: 'V', precoCentavos: 1.5, ativo: true }], 200],
  ])('warns and returns an empty list when %s', (_caso, corpo, status) => {
    http.expectOne(URL).flush(corpo, { status, statusText: 'x' });
    expect(produtos).toEqual([]);
    expect(erro).toHaveBeenCalledOnce();
  });
});
