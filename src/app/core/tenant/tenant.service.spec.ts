import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Loja } from '../../models/loja.model';
import { ehLojaSuspensa } from './loja-suspensa';
import { TenantService } from './tenant.service';

describe('TenantService', () => {
  const API = 'http://localhost:5002/api/tenants';
  let service: TenantService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TenantService);
    http = TestBed.inject(HttpTestingController);
  });

  function carregar(slug: string): () => Loja | null | undefined {
    let loja: Loja | null | undefined;
    service.carregar(slug).subscribe((valor) => (loja = valor));
    return () => loja;
  }

  it('uses the store returned by the API', () => {
    const loja = carregar('loja-nova');
    http.expectOne(`${API}/loja-nova`).flush({
      id: 'uuid',
      slug: 'loja-nova',
      nome: 'Loja Nova',
      logoUrl: null,
      faviconUrl: null,
      whatsapp: '5541999990000',
      tema: { primaria: '#112233', fundo: '#ffffff', texto: '#000000' },
    });

    expect(loja()).toMatchObject({ id: 'uuid', nome: 'Loja Nova', logoUrl: undefined });
    expect(service.slug()).toBe('loja-nova');
  });

  it('falls back to local data when the API is unavailable', () => {
    const loja = carregar('moda-bella');
    http.expectOne(`${API}/moda-bella`).error(new ProgressEvent('error'));
    expect(loja()?.nome).toBe('Moda Bella');
  });

  it('does not open a suspended store with the local data', () => {
    let erro: unknown;
    service.carregar('moda-bella').subscribe({ error: (valor: unknown) => (erro = valor) });
    http
      .expectOne(`${API}/moda-bella`)
      .flush({ codigo: 'loja_suspensa' }, { status: 403, statusText: 'Forbidden' });
    expect(ehLojaSuspensa(erro)).toBe(true);
    expect(service.loja()).toBeNull();
  });

  it('returns null for unknown stores and rejects malformed slugs without a request', () => {
    const desconhecida = carregar('nao-existe');
    http.expectOne(`${API}/nao-existe`).flush(null, { status: 404, statusText: 'Not Found' });
    expect(desconhecida()).toBeNull();

    expect(carregar('../admin')()).toBeNull();
    http.verify();
  });
});
