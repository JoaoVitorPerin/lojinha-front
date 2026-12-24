import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../core/auth/auth.service';
import { AvaliacaoService } from './avaliacao.service';

describe('AvaliacaoService', () => {
  const base = 'http://api.teste/tenants/moda-bella';
  const daApi = {
    id: 'av-1',
    autor: null,
    nota: 4,
    data: '2027-01-05T12:00:00Z',
    titulo: 'Gostei',
    comentario: null,
  };
  let service: AvaliacaoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.teste' },
      ],
    });
    service = TestBed.inject(AvaliacaoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the next page of a product', () => {
    const recebido = vi.fn();
    service.listar('moda-bella', 'p1', 'av-9').subscribe(recebido);
    http
      .expectOne(`${base}/products/p1/reviews?antes=av-9`)
      .flush({ itens: [daApi], temMais: false, total: 11, media: 4.5 });
    expect(recebido).toHaveBeenCalledWith({
      itens: [{ id: 'av-1', nota: 4, data: daApi.data, titulo: 'Gostei' }],
      temMais: false,
      total: 11,
      media: 4.5,
    });
  });

  it('rejects a rating outside the scale', () => {
    const falhou = vi.fn();
    service.listar('moda-bella', 'p1').subscribe({ error: falhou });
    http
      .expectOne(`${base}/products/p1/reviews`)
      .flush({ itens: [{ ...daApi, nota: 6 }], temMais: false, total: 1, media: 6 });
    expect(falhou).toHaveBeenCalled();
  });
});
