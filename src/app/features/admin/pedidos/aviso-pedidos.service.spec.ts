import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminPedidoService } from './admin-pedido.service';
import { AvisoPedidosService } from './aviso-pedidos.service';
import { SomAvisoService } from './som-aviso.service';

describe('AvisoPedidosService', () => {
  const resumo = vi.fn();
  const tocar = vi.fn();
  const informacao = vi.fn();
  const tratarErro = vi.fn();
  const slug = signal('moda-bella');
  let aviso: AvisoPedidosService;

  function responder(ultimoNumero: number, aguardando: number): void {
    resumo.mockReturnValue(of({ ultimoNumero, aguardando }));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const mock of [resumo, tocar, informacao, tratarErro]) mock.mockReset();
    slug.set('moda-bella');
    responder(5, 2);
    TestBed.configureTestingModule({
      providers: [
        AvisoPedidosService,
        { provide: TenantService, useValue: { slug } },
        { provide: AdminPedidoService, useValue: { resumo } },
        { provide: AdminSessaoService, useValue: { tratarErro } },
        { provide: NotificacaoService, useValue: { informacao } },
        { provide: SomAvisoService, useValue: { tocar } },
      ],
    });
    aviso = TestBed.inject(AvisoPedidosService);
    TestBed.tick();
    vi.advanceTimersByTime(0);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('counts the orders already waiting without playing the sound', () => {
    expect(aviso.aguardando()).toBe(2);
    vi.advanceTimersByTime(30_000);
    expect(resumo).toHaveBeenCalledTimes(2);
    expect(tocar).not.toHaveBeenCalled();
  });

  it('warns once about each new order', () => {
    responder(6, 3);
    vi.advanceTimersByTime(60_000);
    expect(tocar).toHaveBeenCalledTimes(1);
    expect(informacao).toHaveBeenCalledWith('Chegou o pedido #6.', 'Pedido novo');
    expect(aviso.novos()).toBe(1);
    responder(8, 5);
    vi.advanceTimersByTime(30_000);
    expect(informacao).toHaveBeenLastCalledWith('Chegaram 2 pedidos novos.', 'Pedido novo');
    expect(aviso.novos()).toBe(3);
  });

  it('does not play when an order only changes status', () => {
    responder(5, 1);
    aviso.atualizar();
    expect(aviso.aguardando()).toBe(1);
    expect(tocar).not.toHaveBeenCalled();
  });

  it('keeps checking after a failure and does not miss the order', () => {
    resumo.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    vi.advanceTimersByTime(30_000);
    expect(tratarErro).not.toHaveBeenCalled();
    responder(6, 3);
    vi.advanceTimersByTime(30_000);
    expect(tocar).toHaveBeenCalledTimes(1);
  });

  it('returns to the login when the session is over', () => {
    resumo.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    vi.advanceTimersByTime(30_000);
    expect(tratarErro).toHaveBeenCalledTimes(1);
  });

  it('starts over when the store changes', () => {
    responder(40, 1);
    slug.set('padaria-do-ze');
    TestBed.tick();
    vi.advanceTimersByTime(0);
    expect(resumo).toHaveBeenLastCalledWith('padaria-do-ze');
    expect(aviso.aguardando()).toBe(1);
    expect(tocar).not.toHaveBeenCalled();
  });

  it('stops checking when the panel closes', () => {
    TestBed.resetTestingModule();
    resumo.mockClear();
    vi.advanceTimersByTime(60_000);
    expect(resumo).not.toHaveBeenCalled();
  });
});
