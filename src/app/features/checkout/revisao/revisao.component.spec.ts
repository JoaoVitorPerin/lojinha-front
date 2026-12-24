import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { Loja } from '../../../models/loja.model';
import { Pedido } from '../../../models/pedido.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EstoqueCarrinhoService } from '../carrinho/estoque-carrinho.service';
import { CupomService } from '../cupom/cupom.service';
import { EnderecoService } from '../endereco/endereco.service';
import { PedidoService } from '../pedido.service';
import { RevisaoComponent } from './revisao.component';

describe('RevisaoComponent', () => {
  let fixture: ComponentFixture<RevisaoComponent>;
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
  const itens: ItemCarrinho[] = [
    { produtoId: 'p1', nome: 'Pão francês', precoCentavos: 1890, quantidade: 2 },
  ];
  const pedido: Pedido = {
    id: 'ped-1',
    numero: 12,
    status: 'aguardando-whatsapp',
    criadoEm: '2026-12-19T15:00:00.000Z',
    itens,
    endereco,
    totalProdutosCentavos: 3780,
    descontoCentavos: 0,
    totalCentavos: 3780,
  };
  const criarPedido = vi.fn().mockReturnValue(of(pedido));
  const limparCarrinho = vi.fn();
  const cupomAplicado = signal<{ codigo: string } | null>(null);
  const conferirCupom = vi.fn();
  const removerCupom = vi.fn();
  const conferir = vi.fn();
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();
  const notificarAviso = vi.fn();

  beforeEach(async () => {
    criarPedido.mockReset().mockReturnValue(of(pedido));
    limparCarrinho.mockReset();
    conferirCupom.mockReset();
    removerCupom.mockReset();
    cupomAplicado.set(null);
    conferir.mockReset();
    notificarSucesso.mockReset();
    notificarErro.mockReset();
    notificarAviso.mockReset();
    await TestBed.configureTestingModule({
      imports: [RevisaoComponent],
      providers: [
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        { provide: TenantService, useValue: { loja: signal(loja) } },
        {
          provide: CarrinhoService,
          useValue: {
            itens: signal(itens),
            temIndisponivel: () => false,
            quantidadeTotal: () => 2,
            totalExibicaoCentavos: () => 3780,
            limpar: limparCarrinho,
          },
        },
        {
          provide: EnderecoService,
          useValue: {
            enderecos: signal([endereco]),
            selecionadoId: signal(endereco.id),
            erro: signal(''),
            erroStatus: signal(null),
          },
        },
        {
          provide: CupomService,
          useValue: {
            cupom: signal(null),
            aplicado: cupomAplicado,
            consultando: signal(false),
            faltaCentavos: signal(0),
            descontoCentavos: signal(378),
            totalCentavos: signal(0),
            conferir: conferirCupom,
            remover: removerCupom,
          },
        },
        { provide: EstoqueCarrinhoService, useValue: { conferir } },
        { provide: PedidoService, useValue: { criar: criarPedido } },
        {
          provide: NotificacaoService,
          useValue: {
            sucesso: notificarSucesso,
            erro: notificarErro,
            aviso: notificarAviso,
          },
        },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RevisaoComponent);
    fixture.detectChanges();
  });

  it('shows the selected address, cart summary, and no payment or donation sections', () => {
    const texto = fixture.nativeElement.textContent;

    expect(texto).toContain(endereco.logradouro);
    expect(texto).toContain('Pão francês');
    expect(texto).toContain('Resumo do pedido');
    expect(texto).not.toContain('Forma de pagamento');
    expect(texto).not.toContain('Doação');
  });

  it('registers the order, clears the cart, and navigates to confirmation', async () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const checkbox = fixture.nativeElement.querySelector('.confirmacao-revisao input');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.botao-finalizar').click();
    await fixture.whenStable();

    expect(criarPedido).toHaveBeenCalledWith(loja.slug, { itens, enderecoId: endereco.id });
    expect(notificarSucesso).toHaveBeenCalledWith('Pedido registrado com sucesso.');
    expect(limparCarrinho).toHaveBeenCalled();
    expect(removerCupom).toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith([
      '/',
      loja.slug,
      'checkout',
      'confirmacao',
      pedido.id,
    ]);
  });

  it('keeps the cart and reuses the order when confirmation navigation fails', async () => {
    const router = TestBed.inject(Router);
    const navegar = vi
      .spyOn(router, 'navigate')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const checkbox = fixture.nativeElement.querySelector('.confirmacao-revisao input');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.botao-finalizar').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(notificarErro).toHaveBeenCalledWith(
      'O pedido foi registrado, mas não foi possível abrir a confirmação. Tente novamente.',
    );
    expect(limparCarrinho).not.toHaveBeenCalled();

    fixture.nativeElement.querySelector('.botao-finalizar').click();
    await fixture.whenStable();

    expect(criarPedido).toHaveBeenCalledTimes(1);
    expect(limparCarrinho).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledTimes(2);
  });

  it('refreshes the cart and asks for a new confirmation when prices or stock changed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    criarPedido.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { title: 'Preço mudou.' } })),
    );
    conferir.mockReset();
    conferirCupom.mockReset();
    cupomAplicado.set({ codigo: 'NATAL10' });
    const checkbox = fixture.nativeElement.querySelector('.confirmacao-revisao input');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.botao-finalizar').click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(notificarErro).toHaveBeenCalledWith('Preço mudou.', 'Pedido');
    expect(criarPedido.mock.calls[0][1].cupom).toEqual({ codigo: 'NATAL10', descontoCentavos: 378 });
    expect(conferir).toHaveBeenCalledTimes(1);
    expect(conferirCupom).toHaveBeenCalledTimes(1);
    expect(checkbox.checked).toBe(false);
    expect(limparCarrinho).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });
});
