import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import Aura from '@primeuix/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { Loja } from '../../../models/loja.model';
import { Pedido } from '../../../models/pedido.model';
import { AvaliacaoService } from '../../../shared/avaliacao.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { PedidoService } from '../../checkout/pedido.service';
import { DadosContaService } from '../dados-conta.service';
import { AvaliacoesComponent } from './avaliacoes.component';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('AvaliacoesComponent', () => {
  let fixture: ComponentFixture<AvaliacoesComponent>;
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
  const pedidos: Pedido[] = [
    {
      id: 'ped-2',
      numero: 2,
      status: 'entregue',
      criadoEm: '2026-12-19T12:00:00.000Z',
      itens: [
        { produtoId: 'p1', nome: 'Pão francês', quantidade: 1, precoCentavos: 100 },
        { produtoId: 'p2', nome: 'Bolo de cenoura', quantidade: 1, precoCentavos: 200 },
      ],
      endereco,
      totalProdutosCentavos: 300,
    },
    {
      id: 'ped-1',
      numero: 1,
      status: 'entregue',
      criadoEm: '2026-12-18T12:00:00.000Z',
      itens: [{ produtoId: 'p1', nome: 'Pão francês', quantidade: 2, precoCentavos: 100 }],
      endereco,
      totalProdutosCentavos: 200,
    },
  ];
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();

  beforeEach(async () => {
    localStorage.removeItem(`avaliacoes:${loja.slug}`);
    notificarSucesso.mockClear();
    notificarErro.mockClear();
    await TestBed.configureTestingModule({
      imports: [AvaliacoesComponent],
      providers: [
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: signal(loja.slug) },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: PedidoService, useValue: { listar: () => of({ itens: pedidos, temMais: false }) } },
        {
          provide: DadosContaService,
          useValue: {
            perfilAtual: signal(null),
            carregar: () => ({
              nomeCompleto: 'João Teste',
              telefone: '41999990000',
              receberOfertas: false,
            }),
          },
        },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        {
          provide: NotificacaoService,
          useValue: { sucesso: notificarSucesso, erro: notificarErro },
        },
        providePrimeNG({ theme: { preset: Aura } }),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AvaliacoesComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem(`avaliacoes:${loja.slug}`);
  });

  it('lists unique purchased products, newest purchase first', () => {
    const linhas = fixture.nativeElement.querySelectorAll('.linha-produto');

    expect(linhas.length).toBe(2);
    expect(linhas[0]!.textContent).toContain('#2');
    expect(fixture.nativeElement.querySelectorAll('[role="tab"]').length).toBe(0);
  });

  it('saves a rating and removes that product from the pending list', async () => {
    fixture.nativeElement.querySelector('.botao-avaliar')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[type="file"]')).toBeNull();
    expect(fixture.nativeElement.textContent.toLowerCase()).not.toContain('vídeo');

    const nota = fixture.nativeElement.querySelector(
      'input[name="nota"][value="5"]',
    ) as HTMLInputElement;
    nota.checked = true;
    nota.dispatchEvent(new Event('change'));

    const titulo = fixture.nativeElement.querySelector('#titulo-avaliacao') as HTMLInputElement;
    titulo.value = 'Muito bom';
    titulo.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const salvar = fixture.nativeElement.querySelector(
      '.botao-enviar-avaliacao',
    ) as HTMLButtonElement;
    expect(salvar.disabled).toBe(false);
    salvar.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.linha-produto').length).toBe(1);
    expect(localStorage.getItem(`avaliacoes:${loja.slug}`)).toContain('"autor":"João"');
    expect(notificarSucesso).toHaveBeenCalledWith(
      'Sua avaliação foi salva neste navegador.',
      'Avaliação',
    );
  });
});
