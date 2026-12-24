import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminCupomService, CupomAdmin } from './admin-cupom.service';
import { AdminCuponsComponent } from './admin-cupons.component';

describe('AdminCuponsComponent', () => {
  const cupom: CupomAdmin = { id: 'c1', codigo: 'NATAL10', percentual: 10, usos: 2, ativo: true };
  const listar = vi.fn();
  const criar = vi.fn();
  const atualizar = vi.fn();
  let fixture: ComponentFixture<AdminCuponsComponent>;
  let elemento: HTMLElement;

  async function montar(cupons: CupomAdmin[]): Promise<void> {
    listar.mockReset().mockReturnValue(of(cupons));
    criar.mockReset().mockImplementation((_slug, dados) => of({ ...cupom, ...dados, id: 'c2' }));
    atualizar.mockReset().mockImplementation((_slug, id, dados) => of({ ...cupom, ...dados, id }));
    TestBed.configureTestingModule({
      providers: [
        { provide: TenantService, useValue: { slug: signal('moda-bella') } },
        { provide: AdminCupomService, useValue: { listar, criar, atualizar } },
        { provide: AdminSessaoService, useValue: { tratarErro: vi.fn() } },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(AdminCuponsComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function clicar(texto: string): void {
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.trim() === texto)!
      .click();
    fixture.detectChanges();
  }

  function preencher(id: string, valor: string): void {
    const campo = elemento.querySelector<HTMLInputElement>('#' + id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(campo.tagName === 'SELECT' ? 'change' : 'input'));
    fixture.detectChanges();
  }

  beforeEach(() => montar([cupom]));

  it('requires only what the chosen type needs and sends just that', () => {
    clicar('Novo cupom');
    preencher('codigo', 'brinde');
    preencher('percentual', '15');
    preencher('tipo', 'sem-desconto');
    clicar('Salvar cupom');
    expect(criar).not.toHaveBeenCalled();
    expect(elemento.textContent).toContain('Diga o que o cliente ganha com o cupom.');

    preencher('descricao', 'Ganhe uma ecobag');
    clicar('Salvar cupom');
    expect(criar).toHaveBeenCalledWith('moda-bella', {
      codigo: 'BRINDE',
      percentual: null,
      valorCentavos: null,
      descricao: 'Ganhe uma ecobag',
      minimoCentavos: null,
      limiteUsos: null,
      validoAte: null,
      ativo: true,
    });
  });

  it.each(['0', '101', '1,5'])('rejects %s percent', (valor) => {
    clicar('Novo cupom');
    preencher('codigo', 'NATAL');
    preencher('percentual', valor);
    clicar('Salvar cupom');
    expect(criar).not.toHaveBeenCalled();
  });

  it('keeps the rules when only deactivating', () => {
    clicar('Desativar');
    expect(atualizar.mock.calls[0]).toMatchObject([
      'moda-bella',
      'c1',
      { codigo: 'NATAL10', percentual: 10, ativo: false },
    ]);
    expect(elemento.querySelector('.situacao')?.textContent?.trim()).toBe('Desativado');
  });

  it('shows why a coupon no longer works', async () => {
    TestBed.resetTestingModule();
    await montar([
      { ...cupom, validoAte: '2020-01-01' },
      { ...cupom, id: 'c3', limiteUsos: 2 },
    ]);
    const situacoes = [...elemento.querySelectorAll('.situacao')].map((e) => e.textContent?.trim());
    expect(situacoes).toEqual(['Vencido', 'Esgotado']);
  });
});
