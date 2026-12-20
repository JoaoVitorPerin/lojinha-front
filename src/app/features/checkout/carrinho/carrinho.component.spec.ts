import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { DadosConta, DadosContaService } from '../../minha-conta/dados-conta.service';
import { CarrinhoService } from './carrinho.service';
import { CarrinhoComponent } from './carrinho.component';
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
  const carregarConta = jasmine.createSpy('carregar');
  const notificarInformacao = jasmine.createSpy('informacao');
  const temSessao = jasmine.createSpy('temSessao').and.returnValue(false);

  beforeEach(async () => {
    carregarConta.calls.reset();
    temSessao.calls.reset();
    temSessao.and.returnValue(false);
    notificarInformacao.calls.reset();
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
            quantidadeTotal: signal(1),
            totalExibicaoCentavos: signal(1000),
            limpar: jasmine.createSpy('limpar'),
            remover: jasmine.createSpy('remover'),
            alterarQuantidade: jasmine.createSpy('alterarQuantidade'),
          },
        },
        {
          provide: DadosContaService,
          useValue: { carregar: carregarConta, perfilAtual: signal(null) },
        },
        {
          provide: NotificacaoService,
          useValue: {
            informacao: notificarInformacao,
            erro: jasmine.createSpy('erro'),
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
    carregarConta.and.returnValue(null);
    const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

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
    carregarConta.and.returnValue(dados);
    const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

    component.continuar();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'endereco']);
  });

  it('continues to delivery for an authenticated session without a saved profile', () => {
    carregarConta.and.returnValue(null);
    temSessao.and.returnValue(true);
    const navegar = spyOn(TestBed.inject(Router), 'navigate').and.returnValue(Promise.resolve(true));

    component.continuar();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'endereco']);
  });
});
