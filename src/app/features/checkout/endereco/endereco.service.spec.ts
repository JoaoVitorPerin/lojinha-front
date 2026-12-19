import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TenantService } from '../../core/tenant/tenant.service';
import { Endereco } from '../../models/endereco.model';
import { EnderecoService } from './endereco.service';

describe('EnderecoService', () => {
  let service: EnderecoService;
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

  beforeEach(() => {
    localStorage.removeItem('enderecos:loja-teste');
    localStorage.removeItem('enderecos:outra-loja');
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: TenantService, useValue: { slug: slug.asReadonly() } },
      ],
    });
    service = TestBed.inject(EnderecoService);
    TestBed.tick();
  });

  afterEach(() => {
    localStorage.removeItem('enderecos:loja-teste');
    localStorage.removeItem('enderecos:outra-loja');
    slug.set('loja-teste');
  });

  it('saves an address and selects it for checkout', () => {
    expect(service.adicionar(endereco)).toBe(true);

    expect(service.enderecos().length).toBe(1);
    expect(service.selecionadoId()).toBe(service.enderecos()[0].id);
    expect(localStorage.getItem('enderecos:loja-teste')).toContain('Rua de teste');
  });

  it('keeps saved addresses separated by tenant', () => {
    service.adicionar(endereco);
    slug.set('outra-loja');
    TestBed.tick();

    expect(service.enderecos()).toEqual([]);
    expect(localStorage.getItem('enderecos:loja-teste')).toContain('Rua de teste');
  });

  it('removes an address and selects another saved address when needed', () => {
    service.adicionar(endereco);
    const primeiro = service.enderecos()[0];
    service.adicionar({ ...endereco, identificacao: 'Trabalho' });
    const segundo = service.enderecos()[1];

    expect(service.remover(segundo.id)).toBe(true);

    expect(service.enderecos()).toEqual([primeiro]);
    expect(service.selecionadoId()).toBe(primeiro.id);
    expect(localStorage.getItem('enderecos:loja-teste')).not.toContain('Trabalho');
  });

  it('clears the selected address when removing the last saved address', () => {
    service.adicionar(endereco);
    const id = service.enderecos()[0].id;

    expect(service.remover(id)).toBe(true);

    expect(service.enderecos()).toEqual([]);
    expect(service.selecionadoId()).toBeNull();
  });
});
