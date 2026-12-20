import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { Loja } from '../../../models/loja.model';
import { Pedido } from '../../../models/pedido.model';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { PedidoService } from '../../checkout/pedido.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { MeusPedidosComponent } from './meus-pedidos.component';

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
    id: 'PED-1',
    lojaId: loja.id,
    lojaSlug: loja.slug,
    lojaNome: loja.nome,
    criadoEm: new Date().toISOString(),
    itens: [],
    endereco,
    totalProdutosCentavos: 0,
  };
  const pedidos = [
    {
      ...pedidoBase,
      itens: [{ produtoId: 'p1', nome: 'Pão francês', precoCentavos: 100, quantidade: 2 }],
    },
    {
      ...pedidoBase,
      id: 'PED-2',
      itens: [{ produtoId: 'p2', nome: 'Bolo de cenoura', precoCentavos: 200, quantidade: 1 }],
    },
  ];

  beforeEach(async () => {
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
        { provide: PedidoService, useValue: { listar: () => pedidos } },
        { provide: NotificacaoService, useValue: { erro: jasmine.createSpy('erro') } },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MeusPedidosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('lists saved orders and filters them by product name', () => {
    expect(fixture.nativeElement.querySelectorAll('.cartao-pedido').length).toBe(2);

    const busca = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    busca.value = 'Bolo';
    busca.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.cartao-pedido').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Bolo de cenoura');
    expect(fixture.nativeElement.textContent).not.toContain('Pão francês');
  });
});
