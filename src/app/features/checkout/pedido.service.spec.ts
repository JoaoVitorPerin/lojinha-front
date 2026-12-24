import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { PedidoService } from './pedido.service';

describe('PedidoService', () => {
  const URL_PEDIDOS = 'http://localhost:5002/api/tenants/moda-bella/me/orders';
  const itens: ItemCarrinho[] = [
    {
      produtoId: 'v1',
      nome: 'Vestido',
      precoCentavos: 1000,
      quantidade: 2,
      tamanho: 'M',
      disponivel: 5,
    },
    { produtoId: 'b1', nome: 'Bolsa', precoCentavos: 500, quantidade: 1 },
  ];
  const resposta = {
    id: 'ped-1',
    numero: 7,
    status: 'aguardando-whatsapp',
    criadoEm: '2027-01-02T12:00:00Z',
    itens: [
      {
        produtoId: 'v1',
        nome: 'Vestido',
        tamanho: 'M',
        precoCentavos: 1000,
        quantidade: 2,
        imagemUrl: null,
      },
    ],
    endereco: {
      identificacao: 'Casa',
      cep: '80000-000',
      logradouro: 'Rua A',
      numero: '1',
      complemento: '',
      referencia: '',
      bairro: 'Centro',
      cidade: 'Curitiba',
      uf: 'PR',
    },
    totalProdutosCentavos: 2500,
    descontoCentavos: 0,
    totalCentavos: 2500,
    cliente: null,
  };
  let service: PedidoService;
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PedidoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function criar(itensPedido = itens) {
    const proximo = vi.fn();
    service
      .criar('moda-bella', { itens: itensPedido, enderecoId: 'e1' })
      .subscribe({ next: proximo, error: () => undefined });
    return { requisicao: http.expectOne(URL_PEDIDOS), proximo };
  }

  it('sends only what the customer chose and the total shown', () => {
    const { requisicao, proximo } = criar();
    const { chave, ...corpo } = requisicao.request.body;

    expect(chave).toMatch(/^[0-9a-f-]{36}$/);
    expect(corpo).toEqual({
      enderecoId: 'e1',
      totalCentavos: 2500,
      itens: [
        { produtoId: 'v1', tamanho: 'M', quantidade: 2 },
        { produtoId: 'b1', quantidade: 1 },
      ],
    });
    requisicao.flush(resposta);
    expect(proximo.mock.calls[0][0]).toMatchObject({ numero: 7, itens: [{ tamanho: 'M' }] });
  });

  it('reuses the key when retrying the same order, and only then', () => {
    const falhar = (tentativa: ReturnType<typeof criar>) => {
      tentativa.requisicao.flush(null, { status: 500, statusText: 'Erro' });
      return tentativa.requisicao.request.body.chave;
    };
    const primeira = falhar(criar());
    expect(falhar(criar())).toBe(primeira);
    expect(falhar(criar([itens[1]]))).not.toBe(primeira);

    const { requisicao } = criar();
    requisicao.flush(resposta);
    expect(criar().requisicao.request.body.chave).not.toBe(requisicao.request.body.chave);
  });

  it('sends only the filled filters and rejects an unexpected response', () => {
    const erro = vi.fn();
    service
      .listar('moda-bella', { busca: ' 12 ', status: undefined, antes: 40 })
      .subscribe({ error: erro });
    http.expectOne(`${URL_PEDIDOS}?antes=40&q=12`).flush({ itens: [{ id: 'x' }], temMais: false });
    expect(erro).toHaveBeenCalled();
  });
});
