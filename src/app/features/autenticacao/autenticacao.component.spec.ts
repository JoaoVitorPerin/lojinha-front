import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { DadosContaService } from '../minha-conta/dados-conta.service';
import { NotificacaoService } from '../../shared/notificacao.service';
import { AutenticacaoComponent } from './autenticacao.component';

describe('AutenticacaoComponent', () => {
  const loja = {
    id: 'loja-1',
    slug: 'loja-teste',
    nome: 'Loja de teste',
    whatsapp: '5500000000000',
    tema: { primaria: '#000000', fundo: '#ffffff', texto: '#000000' },
  };
  const notificarInformacao = jasmine.createSpy('informacao');

  async function criarComponente(modo: 'login' | 'cadastro'): Promise<ComponentFixture<AutenticacaoComponent>> {
    notificarInformacao.calls.reset();
    localStorage.removeItem('dados-conta:loja-teste');
    await TestBed.configureTestingModule({
      imports: [AutenticacaoComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { snapshot: { data: { modo } } } },
        { provide: TenantService, useValue: { loja: signal(loja), slug: () => loja.slug } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: signal(0) } },
        { provide: DadosContaService, useValue: { perfilAtual: signal(null), carregar: () => null } },
        { provide: NotificacaoService, useValue: { informacao: notificarInformacao, erro: jasmine.createSpy('erro') } },
        { provide: PLATFORM_ID, useValue: 'server' },
        provideRouter([]),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(AutenticacaoComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('renders the login form and keeps submission behind the authentication integration', async () => {
    const fixture = await criarComponente('login');
    const email = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    const senha = fixture.nativeElement.querySelector('#senha') as HTMLInputElement;

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Entre na sua conta');
    expect(fixture.nativeElement.querySelector('#nome-completo')).toBeNull();

    email.value = 'cliente@example.com';
    email.dispatchEvent(new Event('input'));
    senha.value = 'senha-segura';
    senha.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    expect(notificarInformacao).toHaveBeenCalled();
    expect(localStorage.getItem('dados-conta:loja-teste')).toBeNull();
  });

  it('validates registration details and requires matching passwords', async () => {
    const fixture = await criarComponente('cadastro');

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
    preencher('email', 'cliente@example.com');
    preencher('senha', 'senha-segura');
    preencher('confirmar-senha', 'outra-senha');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));

    expect(notificarInformacao).not.toHaveBeenCalled();

    preencher('confirmar-senha', 'senha-segura');
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(notificarInformacao).toHaveBeenCalled();
  });
});
