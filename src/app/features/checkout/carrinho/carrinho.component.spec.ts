import { PLATFORM_ID, signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { DadosConta, DadosContaService } from '../../minha-conta/dados-conta.service';
import { CarrinhoService } from './carrinho.service';
import { EstoqueCarrinhoService } from './estoque-carrinho.service';
import { CarrinhoComponent } from './carrinho.component';
import { CupomService } from '../cupom/cupom.service';
import { NotificacaoService } from '../../../shared/notificacao.service';

describe('CarrinhoComponent', () => {
  let component: CarrinhoComponent;
  let fixture: ComponentFixture<CarrinhoComponent>;
  const loja = {
    id: 'loja-1',
    slug: 'loja-teste',
    nome: 'Loja de teste',
    whatsapp: '5500000000000',
    tema: { primaria: '#000000', fundo: '#ffffff', texto: '#000000' },
  };
  const temIndisponivel = signal(false);
  const carregarConta = vi.fn();
  const notificarInformacao = vi.fn();
  const temSessao = vi.fn().mockReturnValue(false);

  beforeEach(async () => {
    temIndisponivel.set(false);
    carregarConta.mockReset();
    temSessao.mockReset();
    temSessao.mockReturnValue(false);
    notificarInformacao.mockReset();
    await TestBed.configureTestingModule({
      imports: [CarrinhoComponent],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'server' },
        { provide: TenantService, useValue: { loja: signal(loja), slug: () => loja.slug } },
        { provide: AuthService, useValue: { temSessao, usuarioDoTenant: () => null } },
        {
          provide: CarrinhoService,
          useValue: {
            itens: signal([]),
            temIndisponivel,
            quantidadeTotal: signal(1),
            totalExibicaoCentavos: signal(1000),
            limpar: vi.fn(),
            remover: vi.fn(),
            alterarQuantidade: vi.fn(),
          },
        },
        {
          provide: CupomService,
          useValue: {
            cupom: signal(null),
            aplicado: signal(null),
            consultando: signal(false),
            faltaCentavos: signal(0),
            descontoCentavos: signal(0),
            totalCentavos: signal(0),
            conferir: vi.fn(),
            remover: vi.fn(),
          },
        },
        { provide: EstoqueCarrinhoService, useValue: { conferir: vi.fn() } },
        {
          provide: DadosContaService,
          useValue: { carregar: carregarConta, perfilAtual: signal(null) },
        },
        {
          provide: NotificacaoService,
          useValue: {
            informacao: notificarInformacao,
            erro: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CarrinhoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('redirects a visitor to login and keeps the checkout destination', () => {
    carregarConta.mockReturnValue(null);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(Promise.resolve(true));

    component.continuar();

    expect(notificarInformacao).toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'login'], {
      queryParams: { returnUrl: `/${loja.slug}/checkout/endereco` },
    });
  });

  it('continues to delivery for a profile already saved for the tenant', () => {
    const dados: DadosConta = {
      nomeCompleto: 'Cliente de teste',
      telefone: '41999990000',
      receberOfertas: false,
    };
    carregarConta.mockReturnValue(dados);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(Promise.resolve(true));

    component.continuar();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'endereco']);
  });

  it('continues to delivery for an authenticated session without a saved profile', () => {
    carregarConta.mockReturnValue(null);
    temSessao.mockReturnValue(true);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(Promise.resolve(true));

    component.continuar();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'endereco']);
  });

  it('does not continue while an item is unavailable', () => {
    temSessao.mockReturnValue(true);
    temIndisponivel.set(true);
    fixture.detectChanges();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.continuar();

    expect(navegar).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.continuar').disabled).toBe(true);
  });
});
