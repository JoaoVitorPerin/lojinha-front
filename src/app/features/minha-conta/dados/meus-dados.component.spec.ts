import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService, UsuarioAutenticado } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Loja } from '../../../models/loja.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { DadosContaService } from '../dados-conta.service';
import { MeusDadosComponent } from './meus-dados.component';

describe('MeusDadosComponent', () => {
  let fixture: ComponentFixture<MeusDadosComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  let usuario: UsuarioAutenticado | null;
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();

  beforeEach(async () => {
    usuario = { id: 'user-1', email: 'pessoa@example.invalid' };
    notificarSucesso.mockReset();
    notificarErro.mockReset();
    await TestBed.configureTestingModule({
      imports: [MeusDadosComponent],
      providers: [
        {
          provide: AuthService,
          useValue: {
            usuarioDoTenant: () => usuario,
            atualizarUsuario: (_slug: string, atualizado: UsuarioAutenticado) => {
              usuario = atualizado;
            },
          },
        },
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: signal(loja.slug) },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        {
          provide: NotificacaoService,
          useValue: { sucesso: notificarSucesso, erro: notificarErro },
        },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MeusDadosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('saves the basic profile in the session user and shows a success toast', () => {
    const preencher = (id: string, value: string) => {
      const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    preencher('nome-completo', 'Pessoa de teste');
    preencher('telefone', '(41) 99999-0000');
    preencher('email', 'pessoa@example.invalid');
    preencher('codigo-indicacao', 'INDICA10');
    fixture.componentInstance.salvarAlteracoes();

    expect(usuario?.name).toBe('Pessoa de teste');
    expect(usuario?.codigoIndicacao).toBe('INDICA10');
    expect(notificarSucesso).toHaveBeenCalledWith(
      'Os dados do seu perfil foram atualizados na sessão.',
      'Meus dados',
    );
  });

  it('loads the profile from the session user for this tenant', async () => {
    usuario = {
      id: 'user-2',
      email: 'pessoa@example.invalid',
      name: 'Pessoa salva',
      phone: '(41) 99999-0000',
    };
    const novaFixture = TestBed.createComponent(MeusDadosComponent);
    novaFixture.detectChanges();
    await novaFixture.whenStable();

    expect(
      (novaFixture.nativeElement.querySelector('#nome-completo') as HTMLInputElement).value,
    ).toBe('Pessoa salva');
  });
});
