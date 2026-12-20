import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { Loja } from '../../models/loja.model';
import { TenantService } from '../../core/tenant/tenant.service';
import { NotificacaoService } from '../notificacao.service';
import { DadosContaService } from '../../features/minha-conta/dados-conta.service';

import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  const loja: Loja = {
    id: 'loja-1',
    slug: 'loja-teste',
    nome: 'Loja de teste',
    logoUrl: '/logos/loja-teste.svg',
    whatsapp: '5500000000000',
    tema: { primaria: '#000000', fundo: '#ffffff', texto: '#000000' },
  };
  let usuario: UsuarioAutenticado | null;

  beforeEach(async () => {
    usuario = null;
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        { provide: TenantService, useValue: { loja: signal(loja) } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: signal(2) } },
        {
          provide: AuthService,
          useValue: {
            usuarioDoTenant: () => usuario,
            atualizarUsuario: (_slug: string, atualizado: UsuarioAutenticado) => {
              usuario = atualizado;
            },
          },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        {
          provide: NotificacaoService,
          useValue: { erro: vi.fn() },
        },
        provideRouter([]),
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('emits the search term as it is typed', () => {
    let buscaEmitida = '';
    component.buscaChange.subscribe((termo) => buscaEmitida = termo);

    const campoBusca = fixture.nativeElement.querySelector('input[type="search"]');
    campoBusca.value = 'café';
    campoBusca.dispatchEvent(new Event('input'));

    expect(buscaEmitida).toBe('café');
  });

  it('links visitors to login from the profile control', () => {
    expect(fixture.nativeElement.querySelector('.perfil')?.getAttribute('href')).toBe(
      '/loja-teste/login',
    );
  });

  it('invites visitors to sign in or register when no account profile is saved', () => {
    expect(fixture.nativeElement.querySelector('.texto-perfil small')?.textContent).toContain(
      'Entre ou',
    );
    expect(fixture.nativeElement.querySelector('.texto-perfil strong')?.textContent).toContain(
      'cadastre-se',
    );
  });

  it('shows the first name from the session user', () => {
    usuario = { id: 'user-1', email: 'joao@example.com', name: 'João Pedro' };
    TestBed.inject(DadosContaService).carregar(loja.slug);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.perfil')?.getAttribute('href')).toBe(
      '/loja-teste/minha-conta',
    );
    expect(fixture.nativeElement.querySelector('.texto-perfil strong')?.textContent).toContain(
      'João',
    );
  });

  it('links the store logo to the tenant storefront', () => {
    expect(fixture.nativeElement.querySelector('.marca')?.getAttribute('href')).toBe(
      '/loja-teste',
    );
  });
});
