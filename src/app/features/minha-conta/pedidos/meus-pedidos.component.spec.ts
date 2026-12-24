import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { Loja } from '../../../models/loja.model';
import { Pedido } from '../../../models/pedido.model';
import { CategoriaService } from '../../catalogo/categoria.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { PedidoService } from '../../checkout/pedido.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { MeusPedidosComponent } from './meus-pedidos.component';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('MeusPedidosComponent', () => {
  let fixture: ComponentFixture<MeusPedidosComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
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
  const pedidoBase: Pedido = {
    id: 'ped-1',
    numero: 1,
    status: 'confirmado',
    criadoEm: new Date().toISOString(),
    itens: [],
    endereco,
    totalProdutosCentavos: 0,
    descontoCentavos: 0,
    totalCentavos: 0,
  };
  const pedidos: Pedido[] = [
    {
      ...pedidoBase,
      itens: [{ produtoId: 'p1', nome: 'Pão francês', precoCentavos: 100, quantidade: 2 }],
    },
    {
      ...pedidoBase,
      id: 'ped-2',
      numero: 2,
      itens: [{ produtoId: 'p2', nome: 'Bolo de cenoura', precoCentavos: 200, quantidade: 1 }],
    },
  ];

  const listar = vi.fn();

  beforeEach(async () => {
    listar.mockReset().mockReturnValue(of({ itens: pedidos, temMais: true }));
    await TestBed.configureTestingModule({
      imports: [MeusPedidosComponent],
      providers: [
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: signal(loja.slug) },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        { provide: PedidoService, useValue: { listar } },
        { provide: NotificacaoService, useValue: { erro: vi.fn() } },
        { provide: CategoriaService, useValue: { listar: () => of([]) } },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MeusPedidosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const cartoes = () => fixture.nativeElement.querySelectorAll('.cartao-pedido');

  it('lists the orders and loads the next page after the last number', () => {
    expect(listar).toHaveBeenCalledWith(loja.slug, {});
    expect(cartoes()).toHaveLength(2);
    expect(cartoes()[0].textContent).toContain('A loja confirmou o seu pedido.');

    listar.mockReturnValue(of({ itens: [{ ...pedidoBase, id: 'ped-0' }], temMais: false }));
    fixture.nativeElement.querySelector('.lista-pedidos > button').click();
    fixture.detectChanges();

    expect(listar).toHaveBeenLastCalledWith(loja.slug, { antes: 2 });
    expect(cartoes()).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.lista-pedidos > button')).toBeNull();
  });

  it('asks the API for the typed text once and tells apart an empty filter result', async () => {
    listar.mockReset().mockReturnValue(of({ itens: [], temMais: false }));
    const busca = fixture.nativeElement.querySelector('.busca-pedidos input') as HTMLInputElement;
    for (const texto of ['B', 'Bolo']) {
      busca.value = texto;
      busca.dispatchEvent(new Event('input'));
    }
    await vi.waitFor(() => expect(listar).toHaveBeenCalled());
    fixture.detectChanges();

    expect(listar).toHaveBeenCalledTimes(1);
    expect(listar).toHaveBeenCalledWith(loja.slug, { busca: 'Bolo' });
    expect(fixture.nativeElement.textContent).toContain('Nenhum pedido encontrado');
  });
});
