import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Endereco } from '../../models/endereco.model';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { Pedido } from '../../models/pedido.model';
import { PedidoService } from './pedido.service';

describe('PedidoService', () => {
  let service: PedidoService;
  const lojaSlug = 'loja-teste';
  const maisAntigoId = 'PED-ANTIGO';
  const maisRecenteId = 'PED-RECENTE';
  const outroTenantId = 'PED-OUTRA-LOJA';
  const endereco: Endereco = {
    id: 'end-1',
    identificacao: 'Casa',
    cep: '80000-000',
    logradouro: 'Rua de teste',
    numero: '10',
    complemento: '',
    referencia: '',
    bairro: 'Centro',
    cidade: 'Curitiba',
    uf: 'PR',
  };
  const itens: ItemCarrinho[] = [
    { produtoId: 'p1', nome: 'Pão francês', precoCentavos: 1890, quantidade: 2 },
  ];

  function pedido(id: string, slug: string, criadoEm: string): Pedido {
    return {
      id,
      lojaId: slug === lojaSlug ? '1' : '2',
      lojaSlug: slug,
      lojaNome: 'Loja de teste',
      criadoEm,
      itens,
      endereco,
      totalProdutosCentavos: 3780,
    };
  }

  beforeEach(() => {
    localStorage.removeItem(`pedido:${lojaSlug}:${maisAntigoId}`);
    localStorage.removeItem(`pedido:${lojaSlug}:${maisRecenteId}`);
    localStorage.removeItem(`pedido:outra-loja:${outroTenantId}`);
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(PedidoService);
  });

  afterEach(() => {
    localStorage.removeItem(`pedido:${lojaSlug}:${maisAntigoId}`);
    localStorage.removeItem(`pedido:${lojaSlug}:${maisRecenteId}`);
    localStorage.removeItem(`pedido:outra-loja:${outroTenantId}`);
  });

  it('lists only valid orders for the requested tenant, newest first', () => {
    localStorage.setItem(
      `pedido:${lojaSlug}:${maisAntigoId}`,
      JSON.stringify(pedido(maisAntigoId, lojaSlug, '2026-12-01T10:00:00.000Z')),
    );
    localStorage.setItem(
      `pedido:${lojaSlug}:${maisRecenteId}`,
      JSON.stringify(pedido(maisRecenteId, lojaSlug, '2026-12-10T10:00:00.000Z')),
    );
    localStorage.setItem(
      `pedido:outra-loja:${outroTenantId}`,
      JSON.stringify(pedido(outroTenantId, 'outra-loja', '2026-12-20T10:00:00.000Z')),
    );

    expect(service.listar(lojaSlug).map((pedidoSalvo) => pedidoSalvo.id)).toEqual([
      maisRecenteId,
      maisAntigoId,
    ]);
  });
});
