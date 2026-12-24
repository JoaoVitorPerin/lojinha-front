import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { CupomService } from './cupom.service';

describe('CupomService', () => {
  const url = (codigo: string) => `http://api.teste/tenants/moda-bella/coupons/${codigo}`;
  const total = signal(9999);
  const aviso = vi.fn();
  const erro = vi.fn();
  let service: CupomService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    total.set(9999);
    aviso.mockReset();
    erro.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.teste' },
        { provide: TenantService, useValue: { slug: signal('moda-bella') } },
        { provide: CarrinhoService, useValue: { totalExibicaoCentavos: total } },
        { provide: NotificacaoService, useValue: { aviso, erro } },
      ],
    });
    service = TestBed.inject(CupomService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('follows the cart total and drops the fraction of a cent', () => {
    service.aplicar(' natal15 ');
    http.expectOne(url('natal15')).flush({ codigo: 'NATAL15', percentual: 15 });
    expect(service.descontoCentavos()).toBe(1499);
    expect(service.totalCentavos()).toBe(8500);
    total.set(1000);
    expect(service.descontoCentavos()).toBe(150);
    expect(localStorage.getItem('cupom:moda-bella')).toBe('NATAL15');
  });

  it('never discounts more than the total', () => {
    service.aplicar('MENOS200');
    http.expectOne(url('MENOS200')).flush({ codigo: 'MENOS200', valorCentavos: 20000 });
    expect(service.totalCentavos()).toBe(0);
  });

  it('applies only after the minimum is reached', () => {
    service.aplicar('CEM');
    http.expectOne(url('CEM')).flush({ codigo: 'CEM', valorCentavos: 500, minimoCentavos: 10000 });
    expect(service.faltaCentavos()).toBe(1);
    expect(service.aplicado()).toBeNull();
    expect(service.descontoCentavos()).toBe(0);
    total.set(10000);
    expect(service.aplicado()?.codigo).toBe('CEM');
    expect(service.totalCentavos()).toBe(9500);
  });

  it('removes a saved coupon that is no longer valid, but not when the API is down', () => {
    localStorage.setItem('cupom:moda-bella', 'NATAL10');
    service.conferir();
    http.expectOne(url('NATAL10')).flush(null, { status: 500, statusText: 'Erro' });
    expect(localStorage.getItem('cupom:moda-bella')).toBe('NATAL10');
    service.conferir();
    http.expectOne(url('NATAL10')).flush(null, { status: 404, statusText: 'Não encontrado' });
    expect(localStorage.getItem('cupom:moda-bella')).toBeNull();
    expect(aviso).toHaveBeenCalled();
  });

  it('ignores a tampered saved code', () => {
    localStorage.setItem('cupom:moda-bella', '../admin');
    service.conferir();
    http.expectNone(() => true);
  });
});
