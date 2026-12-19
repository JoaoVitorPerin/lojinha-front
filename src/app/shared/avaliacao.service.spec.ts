import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AvaliacaoComprador, AvaliacaoService } from './avaliacao.service';

describe('AvaliacaoService', () => {
  let service: AvaliacaoService;
  const avaliacao: AvaliacaoComprador = {
    id: 'AV-1',
    produtoId: 'produto-1',
    pedidoId: 'pedido-1',
    autor: 'João',
    nota: 5,
    data: '2026-12-19T12:00:00.000Z',
    titulo: 'Ótimo produto',
    comentario: 'Gostei muito.',
  };

  beforeEach(() => {
    localStorage.removeItem('avaliacoes:loja-teste');
    localStorage.removeItem('avaliacoes:outra-loja');
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(AvaliacaoService);
  });

  afterEach(() => {
    localStorage.removeItem('avaliacoes:loja-teste');
    localStorage.removeItem('avaliacoes:outra-loja');
  });

  it('saves and lists a review for its tenant', () => {
    service.salvar('loja-teste', avaliacao);

    expect(service.listar('loja-teste')).toEqual([avaliacao]);
    expect(service.listar('outra-loja')).toEqual([]);
  });

  it('does not allow a second review for the same product', () => {
    service.salvar('loja-teste', avaliacao);

    expect(() => service.salvar('loja-teste', { ...avaliacao, id: 'AV-2' })).toThrowError(
      'Este produto já foi avaliado.',
    );
    expect(service.listar('loja-teste')).toEqual([avaliacao]);
  });
});
