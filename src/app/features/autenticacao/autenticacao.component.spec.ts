import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { DadosContaService } from '../minha-conta/dados-conta.service';
import { NotificacaoService } from '../../shared/notificacao.service';
import { AuthService } from '../../core/auth/auth.service';
import { AutenticacaoComponent } from './autenticacao.component';

describe('AutenticacaoComponent', () => {
  const loja = {
    id: 'loja-1',
    slug: 'loja-teste',
    nome: 'Loja de teste',
    whatsapp: '5500000000000',
    tema: { primaria: '#000000', fundo: '#ffffff', texto: '#000000' },
  };
  const notificarInformacao = vi.fn();
  const registrar = vi.fn();
  const entrar = vi.fn();
  const salvarPerfil = vi.fn();
  let navegar: ReturnType<typeof vi.fn>;
  let navegarPorUrl: ReturnType<typeof vi.fn>;
  const respostaCadastro = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 3600,
    tokenType: 'bearer',
    user: { id: 'usuario-1', email: 'cliente@example.com' },
    emailConfirmationRequired: false,
  };

  async function criarComponente(
    modo: 'login' | 'cadastro',
    returnUrl?: string,
  ): Promise<ComponentFixture<AutenticacaoComponent>> {
    notificarInformacao.mockReset();
    registrar.mockReset();
    registrar.mockReturnValue(of(respostaCadastro));
    entrar.mockReset();
    entrar.mockReturnValue(of(respostaCadastro));
    salvarPerfil.mockReset();
    await TestBed.configureTestingModule({
      imports: [AutenticacaoComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: { modo },
              queryParams: returnUrl ? { returnUrl } : {},
              queryParamMap: { get: (chave: string) => (chave === 'returnUrl' ? returnUrl ?? null : null) },
            },
          },
        },
        { provide: TenantService, useValue: { loja: signal(loja), slug: () => loja.slug } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: signal(0) } },
        { provide: DadosContaService, useValue: { perfilAtual: signal(null), carregar: () => null, salvar: salvarPerfil } },
        {
          provide: NotificacaoService,
          useValue: {
            informacao: notificarInformacao,
            erro: vi.fn(),
            sucesso: vi.fn(),
            aviso: vi.fn(),
          },
        },
        {
          provide: AuthService,
          useValue: {
            registrar,
            entrar,
            usuarioDoTenant: () => null,
          },
        },
        { provide: PLATFORM_ID, useValue: 'server' },
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    navegarPorUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AutenticacaoComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('logs in with email and password and redirects to the preserved return URL', async () => {
    const fixture = await criarComponente('login', '/loja-teste/checkout/endereco');
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const senha = fixture.nativeElement.querySelector('#senha') as HTMLInputElement;

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Entre na sua conta');
    expect(fixture.nativeElement.querySelector('#nome-completo')).toBeNull();

    email.value = 'cliente@example.com';
    email.dispatchEvent(new Event('input'));
    senha.value = 'senha-segura';
    senha.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    expect(entrar).toHaveBeenCalledWith('loja-teste', {
      email: 'cliente@example.com',
      password: 'senha-segura',
    });
    expect(salvarPerfil).toHaveBeenCalled();
    expect(navegarPorUrl).toHaveBeenCalledWith('/loja-teste/checkout/endereco');
  });

  it('validates registration details and submits only the fields expected by the API', async () => {
    const fixture = await criarComponente('cadastro', '/loja-teste/checkout/endereco');

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Criar sua conta');
    expect(fixture.nativeElement.querySelector('#nome-completo')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#telefone')).toBeTruthy();

    const preencher = (id: string, value: string) => {
      const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    preencher('nome-completo', 'Cliente de teste');
    preencher('telefone', '41999990000');
    preencher('cpf', '123.456.789-00');
    preencher('email', 'cliente@example.com');
    preencher('senha', 'senha-segura');
    preencher('confirmar-senha', 'outra-senha');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    expect(notificarInformacao).not.toHaveBeenCalled();
    expect(registrar).not.toHaveBeenCalled();

    preencher('cpf', '52998224725');
    preencher('confirmar-senha', 'senha-segura');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(registrar).toHaveBeenCalledWith('loja-teste', {
      name: 'Cliente de teste',
      cpf: '52998224725',
      email: 'cliente@example.com',
      phone: '41999990000',
      password: 'senha-segura',
    });
    expect(salvarPerfil).toHaveBeenCalledWith('loja-teste', {
      nomeCompleto: 'Cliente de teste',
      telefone: '41999990000',
      cpfCnpj: '52998224725',
      email: 'cliente@example.com',
      receberOfertas: false,
    });
    expect(navegarPorUrl).toHaveBeenCalledWith('/loja-teste/checkout/endereco');
  });

});
