import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DadosConta, DadosContaService } from './dados-conta.service';

describe('DadosContaService', () => {
  let service: DadosContaService;
  const chave = 'dados-conta:loja-teste';
  const dados: DadosConta = {
    nomeCompleto: 'Pessoa de teste',
    telefone: '(41) 99999-0000',
    receberOfertas: true,
    cpfCnpj: 'documento-teste',
    email: 'pessoa@example.invalid',
    codigoIndicacao: 'INDICA10',
  };

  beforeEach(() => {
    localStorage.removeItem(chave);
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(DadosContaService);
  });

  afterEach(() => localStorage.removeItem(chave));

  it('saves and loads profile data for the current tenant', () => {
    service.salvar('loja-teste', dados);

    expect(service.carregar('loja-teste')).toEqual(dados);
    expect(service.perfilAtual()).toEqual({ lojaSlug: 'loja-teste', dados });
    expect(localStorage.getItem(chave)).toContain('Pessoa de teste');
  });

  it('returns null when the tenant has no saved profile', () => {
    expect(service.carregar('loja-teste')).toBeNull();
    expect(service.perfilAtual()).toEqual({ lojaSlug: 'loja-teste', dados: null });
  });
});
