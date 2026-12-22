import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { EnderecoService } from './endereco.service';

describe('EnderecoService', () => {
  let service: EnderecoService;
  let http: HttpTestingController;
  const slug = signal('loja-teste');
  const endereco: Omit<Endereco, 'id'> = {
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
  const baseUrl = 'http://localhost:5002/api/tenants/loja-teste/me/addresses';
  const respostaApi = (
    dados: Omit<Endereco, 'id'>,
    id: string,
    isPreferred: boolean,
  ) => ({ ...dados, id, isPreferred });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: API_BASE_URL, useValue: 'http://localhost:5002/api' },
        { provide: TenantService, useValue: { slug: slug.asReadonly() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(EnderecoService);
    TestBed.tick();
    http.expectOne(baseUrl).flush([]);
  });

  afterEach(() => {
    http.verify();
    slug.set('loja-teste');
  });

  it('creates an address through the tenant API and selects the first saved address', () => {
    const requestSubscription = service.adicionar(endereco).subscribe();
    const request = http.expectOne(baseUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(endereco);
    expect(request.request.body).not.toHaveProperty('userId');
    expect(request.request.body).not.toHaveProperty('tenantId');
    request.flush(respostaApi(endereco, 'address-1', true));

    expect(service.enderecos()).toEqual([{ ...endereco, id: 'address-1' }]);
    expect(service.selecionadoId()).toBe('address-1');
    requestSubscription.unsubscribe();
  });

  it('loads saved addresses from the active tenant API', () => {
    const savedAddress = { ...endereco, id: 'address-1', isPreferred: true };
    slug.set('outra-loja');
    TestBed.tick();

    const request = http.expectOne(
      'http://localhost:5002/api/tenants/outra-loja/me/addresses',
    );
    request.flush([savedAddress]);

    expect(service.enderecos()).toEqual([{ ...endereco, id: 'address-1' }]);
    expect(service.selecionadoId()).toBe('address-1');
  });

  it('deletes an address and reloads the remaining server addresses', () => {
    const savedAddress = respostaApi(endereco, 'address-1', true);
    service.adicionar(endereco).subscribe();
    http.expectOne(baseUrl).flush(savedAddress);

    service.remover('address-1').subscribe();
    http.expectOne(`${baseUrl}/address-1`).flush(null);
    http.expectOne(baseUrl).flush([]);

    expect(service.enderecos()).toEqual([]);
    expect(service.selecionadoId()).toBeNull();
  });

  it('updates an address with the tenant API and replaces the server state', () => {
    service.adicionar(endereco).subscribe();
    http.expectOne(baseUrl).flush(respostaApi(endereco, 'address-1', true));
    const atualizado = { ...endereco, numero: '22', complemento: 'Fundos' };

    service.atualizar({ ...atualizado, id: 'address-1' }).subscribe();
    const request = http.expectOne(`${baseUrl}/address-1`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(atualizado);
    request.flush(respostaApi(atualizado, 'address-1', true));

    expect(service.enderecos()).toEqual([{ ...atualizado, id: 'address-1' }]);
    expect(service.selecionadoId()).toBe('address-1');
  });

  it('changes the preferred address only after the API confirms the selection', () => {
    service.adicionar(endereco).subscribe();
    http.expectOne(baseUrl).flush(respostaApi(endereco, 'address-1', true));
    const secondAddress = { ...endereco, identificacao: 'Trabalho' };
    service.adicionar(secondAddress).subscribe();
    http.expectOne(baseUrl).flush(respostaApi(secondAddress, 'address-2', false));

    service.selecionar('address-2').subscribe();
    const request = http.expectOne(`${baseUrl}/address-2/preferred`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({});
    request.flush(respostaApi(secondAddress, 'address-2', true));

    expect(service.selecionadoId()).toBe('address-2');
  });

  it('does not import legacy local addresses and exposes API unauthorized failures', () => {
    localStorage.setItem('enderecos:loja-teste', JSON.stringify([{
      ...endereco,
      id: 'legacy-address',
    }]));
    service.recarregar();
    http.expectOne(baseUrl).flush(
      { title: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(service.enderecos()).toEqual([]);
    expect(service.erroStatus()).toBe(401);
    expect(service.erro()).toBe('Sua sessão expirou. Entre novamente para continuar.');
    localStorage.removeItem('enderecos:loja-teste');
  });

  it('reports malformed API address responses instead of adding invalid data', () => {
    let erroRecebido: unknown;
    service.adicionar(endereco).subscribe({ error: (erro) => (erroRecebido = erro) });
    http.expectOne(baseUrl).flush({ ...endereco, id: 'address-1' });

    expect(erroRecebido).toBeTruthy();
    expect(service.enderecos()).toEqual([]);
    expect(service.erro()).toBe('A API retornou um endereço em formato inválido.');
  });
});
