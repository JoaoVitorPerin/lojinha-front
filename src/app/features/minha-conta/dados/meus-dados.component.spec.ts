import { PLATFORM_ID, signal } from '@angular/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL, AuthService, UsuarioAutenticado } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Loja } from '../../../models/loja.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { MeusDadosComponent } from './meus-dados.component';
import { of } from 'rxjs';
import { CategoriaService } from '../../../features/catalogo/categoria.service';

describe('MeusDadosComponent', () => {
  let fixture: ComponentFixture<MeusDadosComponent>;
  let http: HttpTestingController;
  let usuario: UsuarioAutenticado;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();

  beforeEach(async () => {
    usuario = {
      id: 'user-1',
      email: 'pessoa@example.invalid',
      name: 'Pessoa anterior',
      phone: '41999990000',
      cpf: '52998224725',
      cpfCnpj: '52998224725',
      receberOfertas: false,
      codigoIndicacao: '',
    };
    notificarSucesso.mockReset();
    notificarErro.mockReset();
    await TestBed.configureTestingModule({
      imports: [MeusDadosComponent],
      providers: [
        { provide: CategoriaService, useValue: { listar: () => of([]) } },
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:5002/api' },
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

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MeusDadosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function preencher(id: string, value: string): void {
    const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function submeter(): void {
    fixture.componentInstance.salvarAlteracoes();
    fixture.detectChanges();
  }

  it('updates the profile via API, omits read-only email and refreshes the session user', () => {
    preencher('nome-completo', 'Pessoa Atualizada');
    preencher('telefone', '(41) 98888-7777');
    preencher('cpf-cnpj', '11.222.333/0001-81');
    preencher('codigo-indicacao', 'INDICA10');
    const receberOfertas = fixture.nativeElement.querySelector(
      'input[type="checkbox"][formControlName="receberOfertas"]',
    ) as HTMLInputElement;
    receberOfertas.checked = true;
    receberOfertas.dispatchEvent(new Event('change', { bubbles: true }));
    submeter();

    const request = http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/me');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      name: 'Pessoa Atualizada',
      phone: '41988887777',
      cpfCnpj: '11222333000181',
      receberOfertas: true,
      codigoIndicacao: 'INDICA10',
    });
    expect(request.request.body).not.toHaveProperty('email');
    expect(request.request.body).not.toHaveProperty('userId');
    expect(request.request.body).not.toHaveProperty('tenantId');
    expect((fixture.nativeElement.querySelector('#email') as HTMLInputElement).readOnly).toBe(true);

    request.flush({
      id: 'user-1',
      email: 'pessoa@example.invalid',
      name: 'Pessoa Atualizada',
      phone: '41988887777',
      cpf: '11222333000181',
      receberOfertas: true,
      codigoIndicacao: 'INDICA10',
    });
    fixture.detectChanges();

    expect(usuario).toMatchObject({
      id: 'user-1',
      email: 'pessoa@example.invalid',
      name: 'Pessoa Atualizada',
      phone: '41988887777',
      cpf: '11222333000181',
      cpfCnpj: '11222333000181',
    });
    expect(notificarSucesso).toHaveBeenCalledWith(
      'Os dados do seu perfil foram atualizados.',
      'Meus dados',
    );
    expect(notificarErro).not.toHaveBeenCalled();
  });

  it('blocks invalid CPF/CNPJ without making an API request', () => {
    preencher('nome-completo', 'Pessoa Atualizada');
    preencher('telefone', '41999990000');
    preencher('cpf-cnpj', '123.456.789-00');
    submeter();

    expect(http.match('http://localhost:5002/api/tenants/padaria-do-ze/me')).toHaveLength(0);
    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Informe um CPF ou CNPJ válido');
  });

  it('shows API CPF conflicts without changing the user or showing success', () => {
    const usuarioAnterior = { ...usuario };
    preencher('nome-completo', 'Pessoa Atualizada');
    preencher('telefone', '41999990000');
    preencher('cpf-cnpj', '52998224725');
    submeter();

    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/me').flush(
      { title: 'Conflict', detail: 'CPF/CNPJ já cadastrado.' },
      { status: 409, statusText: 'Conflict' },
    );

    expect(usuario).toEqual(usuarioAnterior);
    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarErro).toHaveBeenCalledWith('CPF/CNPJ já cadastrado.', 'Meus dados');
  });

  it('redirects an expired session to tenant login with the profile return URL', () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    preencher('nome-completo', 'Pessoa Atualizada');
    preencher('telefone', '41999990000');
    submeter();

    http.expectOne('http://localhost:5002/api/tenants/padaria-do-ze/me').flush(
      { title: 'Unauthorized' },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarErro).toHaveBeenCalledWith(
      'Sua sessão expirou. Entre novamente para continuar.',
      'Meus dados',
    );
    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'login'], {
      queryParams: { returnUrl: `/${loja.slug}/minha-conta/dados` },
    });
  });
});
