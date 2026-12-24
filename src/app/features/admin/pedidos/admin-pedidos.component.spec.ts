import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Pedido } from '../../../models/pedido.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminPedidoService } from './admin-pedido.service';
import { AdminPedidosComponent } from './admin-pedidos.component';
import { AvisoPedidosService } from './aviso-pedidos.service';

describe('AdminPedidosComponent', () => {
  const pedido: Pedido = {
    id: 'ped-1',
    numero: 7,
    status: 'aguardando-whatsapp',
    criadoEm: '2027-01-02T12:00:00Z',
    itens: [{ nome: 'Vestido', tamanho: 'M', precoCentavos: 1000, quantidade: 2 }],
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
    totalProdutosCentavos: 2000,
    descontoCentavos: 0,
    totalCentavos: 2000,
    cliente: { nome: 'Ana', telefone: '41988887777' },
  };
  const listar = vi.fn();
  const mudarStatus = vi.fn();
  const tratarErro = vi.fn();
  const novos = signal(0);
  const atualizar = vi.fn();
  let fixture: ComponentFixture<AdminPedidosComponent>;
  let elemento: HTMLElement;

  beforeEach(async () => {
    listar.mockReset().mockReturnValue(of({ itens: [pedido], temMais: false }));
    mudarStatus
      .mockReset()
      .mockImplementation((_slug, _id, status) => of({ ...pedido, status }));
    tratarErro.mockReset();
    atualizar.mockReset();
    novos.set(0);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: TenantService,
          useValue: { slug: signal('moda-bella'), loja: signal({ nome: 'Moda Bella' }) },
        },
        { provide: AdminPedidoService, useValue: { listar, mudarStatus } },
        { provide: AdminSessaoService, useValue: { tratarErro } },
        {
          provide: AvisoPedidosService,
          useValue: { novos, atualizar, marcarVistos: () => novos.set(0) },
        },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(AdminPedidosComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  function clicar(texto: string): void {
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === texto)!
      .click();
    fixture.detectChanges();
  }

  it('shows the order with its size and a link to the customer', () => {
    expect(elemento.querySelector('article')?.textContent).toContain('Tamanho M');
    expect(elemento.querySelector('article a')?.getAttribute('href')).toContain(
      'https://wa.me/5541988887777?text=',
    );
  });

  it('confirms the order and then offers the next steps', () => {
    clicar('Confirmar');
    expect(mudarStatus).toHaveBeenCalledWith('moda-bella', 'ped-1', 'confirmado');
    expect(elemento.querySelector('.situacao')?.textContent).toBe('Confirmado');
    expect(atualizar).toHaveBeenCalledTimes(1);
    clicar('Marcar como entregue');
    expect(elemento.querySelector('.situacao')?.textContent).toBe('Entregue');
  });

  it('cancels only after confirmation', () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    clicar('Cancelar');
    expect(mudarStatus).not.toHaveBeenCalled();
    confirmar.mockReturnValue(true);
    clicar('Cancelar');
    expect(elemento.querySelector('.situacao')?.textContent).toBe('Cancelado');
    expect(elemento.querySelectorAll('.acoes-pedido button')).toHaveLength(0);
  });

  it('offers to show the orders that arrived after the list was loaded', () => {
    novos.set(2);
    fixture.detectChanges();
    listar.mockClear();
    clicar('Chegaram 2 pedidos novos · Mostrar');
    expect(listar).toHaveBeenCalledTimes(1);
    expect(elemento.querySelector('.novos')).toBeNull();
  });

  it('reloads the list when the order had already changed', () => {
    mudarStatus.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    listar.mockClear();
    clicar('Confirmar');
    expect(tratarErro).toHaveBeenCalled();
    expect(listar).toHaveBeenCalledTimes(1);
  });
});
