import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminAvaliacaoService, AvaliacaoAdmin } from './admin-avaliacao.service';
import { AdminAvaliacoesComponent } from './admin-avaliacoes.component';

describe('AdminAvaliacoesComponent', () => {
  const avaliacao: AvaliacaoAdmin = {
    id: 'av-1',
    produtoId: 'p1',
    produtoNome: 'Vestido',
    nota: 1,
    data: '2027-01-05T12:00:00Z',
    titulo: 'Ruim',
    oculta: false,
  };
  const listar = vi.fn();
  const mudarVisibilidade = vi.fn();
  const tratarErro = vi.fn();
  let fixture: ComponentFixture<AdminAvaliacoesComponent>;
  let elemento: HTMLElement;

  beforeEach(async () => {
    listar.mockReset().mockReturnValue(of({ itens: [avaliacao], temMais: true }));
    mudarVisibilidade.mockReset().mockReturnValue(of(undefined));
    tratarErro.mockReset();
    TestBed.configureTestingModule({
      providers: [
        { provide: TenantService, useValue: { slug: signal('moda-bella') } },
        { provide: AdminAvaliacaoService, useValue: { listar, mudarVisibilidade } },
        { provide: AdminSessaoService, useValue: { tratarErro } },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn() } },
        provideRouter([]),
      ],
    });
    fixture = TestBed.createComponent(AdminAvaliacoesComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  function clicar(texto: string): void {
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === texto)!
      .click();
    fixture.detectChanges();
  }

  it('hides a review and shows it again', () => {
    clicar('Ocultar da loja');
    expect(mudarVisibilidade).toHaveBeenCalledWith('moda-bella', 'av-1', true);
    expect(elemento.querySelector('.etiqueta')?.textContent).toBe('Oculta');
    clicar('Mostrar na loja');
    expect(mudarVisibilidade).toHaveBeenLastCalledWith('moda-bella', 'av-1', false);
    expect(elemento.querySelector('.etiqueta')).toBeNull();
  });

  it('keeps the review as it was when the change fails', () => {
    mudarVisibilidade.mockReturnValue(throwError(() => new Error('falhou')));
    clicar('Ocultar da loja');
    expect(tratarErro).toHaveBeenCalled();
    expect(elemento.querySelector('.etiqueta')).toBeNull();
  });

  it('loads the next reviews after the last one shown', () => {
    listar.mockReturnValue(of({ itens: [{ ...avaliacao, id: 'av-0' }], temMais: false }));
    clicar('Carregar mais');
    expect(listar).toHaveBeenLastCalledWith('moda-bella', 'av-1');
    expect(elemento.querySelectorAll('article')).toHaveLength(2);
  });
});
