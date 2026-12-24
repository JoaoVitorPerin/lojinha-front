import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { Loja } from '../../../models/loja.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { DadosContaService } from '../dados-conta.service';
import { EnderecoService } from '../../checkout/endereco/endereco.service';
import { MeusEnderecosComponent } from './meus-enderecos.component';
import { CategoriaService } from '../../../features/catalogo/categoria.service';

describe('MeusEnderecosComponent', () => {
  let fixture: ComponentFixture<MeusEnderecosComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const endereco: Endereco = {
    id: 'address-1',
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
  const enderecos = signal([endereco]);
  const selecionadoId = signal<string | null>(endereco.id);
  const carregado = signal(true);
  const erro = signal('');
  const erroStatus = signal<number | null>(null);
  const remover = vi.fn();
  const selecionar = vi.fn();
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();

  beforeEach(async () => {
    enderecos.set([endereco]);
    selecionadoId.set(endereco.id);
    carregado.set(true);
    erro.set('');
    erroStatus.set(null);
    remover.mockReset().mockReturnValue(of(undefined));
    selecionar.mockReset().mockReturnValue(of(undefined));
    notificarSucesso.mockReset();
    notificarErro.mockReset();

    await TestBed.configureTestingModule({
      imports: [MeusEnderecosComponent],
      providers: [
        { provide: CategoriaService, useValue: { listar: () => of([]) } },
        {
          provide: EnderecoService,
          useValue: {
            enderecos: enderecos.asReadonly(),
            selecionadoId: selecionadoId.asReadonly(),
            carregado: carregado.asReadonly(),
            erro: erro.asReadonly(),
            erroStatus: erroStatus.asReadonly(),
            remover,
            selecionar,
            recarregar: vi.fn(),
          },
        },
        { provide: TenantService, useValue: { loja: signal(loja), slug: signal(loja.slug) } },
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: signal(0) } },
        { provide: DadosContaService, useValue: { perfilAtual: signal(null), carregar: () => null } },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: NotificacaoService,
          useValue: {
            sucesso: notificarSucesso,
            erro: notificarErro,
            informacao: vi.fn(),
            aviso: vi.fn(),
          },
        },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MeusEnderecosComponent);
    fixture.detectChanges();
  });

  it('only confirms removal after the API operation succeeds', () => {
    fixture.componentInstance.confirmarRemocao(endereco);
    fixture.componentInstance.removerEndereco();

    expect(remover).toHaveBeenCalledWith(endereco.id);
    expect(notificarSucesso).toHaveBeenCalledWith('Endereço removido.', 'Endereços');
  });

  it('shows the API error and does not report success when removal fails', () => {
    remover.mockImplementation(() => {
      erro.set('Endereço não pode ser removido.');
      return throwError(() => new Error('conflict'));
    });
    fixture.componentInstance.confirmarRemocao(endereco);
    fixture.componentInstance.removerEndereco();
    fixture.detectChanges();

    expect(notificarErro).toHaveBeenCalledWith(
      'Endereço não pode ser removido.',
      'Endereços',
    );
    expect(notificarSucesso).not.toHaveBeenCalled();
  });
});
