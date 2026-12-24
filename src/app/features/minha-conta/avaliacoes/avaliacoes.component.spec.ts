import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import Aura from '@primeuix/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Loja } from '../../../models/loja.model';
import { AvaliacaoService } from '../../../shared/avaliacao.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { AvaliacoesComponent } from './avaliacoes.component';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('AvaliacoesComponent', () => {
  let fixture: ComponentFixture<AvaliacoesComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const pendentes = [
    { produtoId: 'p1', nome: 'Pão francês', pedidoNumero: 2, compradoEm: '2026-12-19T12:00:00.000Z' },
    { produtoId: 'p2', nome: 'Bolo de cenoura', pedidoNumero: 1, compradoEm: '2026-12-18T12:00:00.000Z' },
  ];
  const listarPendentes = vi.fn();
  const criar = vi.fn();
  const notificarSucesso = vi.fn();
  const notificarErro = vi.fn();

  beforeEach(async () => {
    listarPendentes.mockReset().mockReturnValue(of({ pendentes, avaliados: 0 }));
    criar.mockReset().mockReturnValue(of({}));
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
        { provide: AvaliacaoService, useValue: { pendentes: listarPendentes, criar } },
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

  it('lists the received products, newest purchase first', () => {
    const linhas = fixture.nativeElement.querySelectorAll('.linha-produto');

    expect(linhas.length).toBe(2);
    expect(linhas[0]!.textContent).toContain('#2');
    expect(fixture.nativeElement.querySelectorAll('[role="tab"]').length).toBe(0);
  });

  function preencherEEnviar(): void {
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('.botao-avaliar')!.click();
    fixture.detectChanges();
    const nota = page.querySelector<HTMLInputElement>('input[name="nota"][value="5"]')!;
    nota.checked = true;
    nota.dispatchEvent(new Event('change'));
    const titulo = page.querySelector<HTMLInputElement>('#titulo-avaliacao')!;
    titulo.value = ' Muito bom ';
    titulo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    page.querySelector<HTMLButtonElement>('.botao-enviar-avaliacao')!.click();
    fixture.detectChanges();
  }

  it('sends the review and removes that product from the pending list', () => {
    preencherEEnviar();
    expect(criar).toHaveBeenCalledWith(loja.slug, {
      produtoId: 'p1',
      nota: 5,
      titulo: 'Muito bom',
      anonimo: false,
    });
    expect(fixture.nativeElement.querySelectorAll('.linha-produto').length).toBe(1);
    expect(notificarSucesso).toHaveBeenCalled();
  });

  it('reloads the list when the product had already been reviewed', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    criar.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    listarPendentes.mockClear().mockReturnValue(of({ pendentes: [], avaliados: 2 }));
    preencherEEnviar();
    expect(notificarErro).toHaveBeenCalled();
    expect(listarPendentes).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('Você já avaliou todos os produtos');
  });
});
