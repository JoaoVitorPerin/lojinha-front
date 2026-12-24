import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { Endereco } from '../../models/endereco.model';
import { Loja } from '../../models/loja.model';
import { Pedido } from '../../models/pedido.model';
import { NotificacaoService } from '../../shared/notificacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { PedidoService } from '../checkout/pedido.service';
import { DadosContaService } from './dados-conta.service';
import { MinhaContaComponent } from './minha-conta.component';
import { of } from 'rxjs';
import { CategoriaService } from '../../features/catalogo/categoria.service';

describe('MinhaContaComponent', () => {
  let component: MinhaContaComponent;
  let fixture: ComponentFixture<MinhaContaComponent>;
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
  const pedido: Pedido = {
    id: 'ped-1',
    numero: 27,
    criadoEm: '2026-12-19T12:00:00.000Z',
    itens: [{ produtoId: 'p1', nome: 'Pão francês', quantidade: 2, precoCentavos: 1000 }],
    endereco,
    totalProdutosCentavos: 2000,
    descontoCentavos: 0,
    totalCentavos: 2000,
    status: 'aguardando-whatsapp',
  };
  const listarPedidos = vi.fn();
  let usuario: UsuarioAutenticado | null;

  beforeEach(async () => {
    usuario = { id: 'user-1', email: 'pessoa@example.invalid' };
    listarPedidos.mockReset();
    listarPedidos.mockReturnValue(of({ itens: [], temMais: false }));
    await TestBed.configureTestingModule({
      imports: [MinhaContaComponent],
      providers: [
        { provide: CategoriaService, useValue: { listar: () => of([]) } },
        {
          provide: AuthService,
          useValue: {
            usuarioDoTenant: () => usuario,
            temSessao: () => usuario !== null,
            atualizarUsuario: (_slug: string, atualizado: UsuarioAutenticado) => {
              usuario = atualizado;
            },
          },
        },
        { provide: TenantService, useValue: { loja: signal(loja), slug: () => loja.slug } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        { provide: PedidoService, useValue: { listar: listarPedidos } },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: NotificacaoService,
          useValue: { informacao: vi.fn(), erro: vi.fn() },
        },
        provideRouter([]),
      ],
    }).compileComponents();
  });

  beforeEach(async () => {
    fixture = TestBed.createComponent(MinhaContaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows the account dashboard and its shortcuts', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Central Minha Conta');
    expect(fixture.nativeElement.textContent).toContain('Bem-vindo à sua conta');
    expect(fixture.nativeElement.querySelectorAll('.atalho-conta').length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('Nenhum pedido por aqui ainda');
  });

  it('shows the newest order with its items and total', () => {
    listarPedidos.mockReturnValue(of({ itens: [pedido], temMais: false }));
    component.carregarPedidos();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('#27');
    expect(fixture.nativeElement.textContent).toContain('Pão francês');
    expect(fixture.nativeElement.textContent).toContain('Aguardando WhatsApp');
    expect(fixture.nativeElement.querySelector('.botao-detalhes-pedido')?.getAttribute('href')).toBe(
      `/${loja.slug}/checkout/confirmacao/${pedido.id}`,
    );
  });

  it('welcomes the customer by first name from the session user', () => {
    usuario = { id: 'user-1', email: 'pessoa@example.invalid', name: 'João Pedro' };
    TestBed.inject(DadosContaService).carregar(loja.slug);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.dados-perfil h2')?.textContent).toContain(
      'Bem-vindo, João!',
    );
    expect(fixture.nativeElement.querySelector('.texto-perfil strong')?.textContent).toContain(
      'João',
    );
  });

  it('navigates to address management from the addresses shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement.querySelectorAll('.atalho-conta')[2]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'enderecos']);
  });

  it('navigates to the review page from the reviews shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement.querySelectorAll('.atalho-conta')[3]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'avaliacoes']);
  });

  it('navigates to the profile data page from the data shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement.querySelectorAll('.atalho-conta')[1]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'dados']);
  });

  it('navigates to the order list from the orders shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    fixture.nativeElement.querySelectorAll('.atalho-conta')[0]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'pedidos']);
  });
});
