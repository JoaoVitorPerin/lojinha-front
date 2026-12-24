import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BuscaService } from '../../features/catalogo/busca/busca.service';
import { Produto } from '../../models/produto.model';
import { BuscaProdutosComponent } from './busca-produtos.component';

describe('BuscaProdutosComponent', () => {
  const buscar = vi.fn();
  let fixture: ComponentFixture<BuscaProdutosComponent>;
  let pagina: HTMLElement;

  const produto = (nome: string): Produto => ({
    id: nome,
    lojaId: 'l1',
    nome,
    precoCentavos: 1000,
    precoDescontoCentavos: 800,
    ativo: true,
  });

  beforeEach(() => {
    vi.useFakeTimers();
    buscar.mockReset().mockReturnValue(of({ produtos: [produto('bolo'), produto('bala')], total: 9 }));
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: BuscaService, useValue: { buscar } }],
    });
    fixture = TestBed.createComponent(BuscaProdutosComponent);
    fixture.componentRef.setInput('lojaSlug', 'loja');
    fixture.detectChanges();
    pagina = fixture.nativeElement;
    document.body.append(pagina);
  });

  afterEach(() => {
    pagina.remove();
    vi.useRealTimers();
  });

  const campo = () => pagina.querySelector('input')!;
  const painel = () => pagina.querySelector('.sugestoes');

  function digitar(texto: string, espera = 250): void {
    campo().value = texto;
    campo().dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(espera);
    fixture.detectChanges();
  }

  function tecla(alvo: Element, key: string): void {
    alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    fixture.detectChanges();
  }

  it('searches once, after the customer pauses typing', () => {
    digitar('bo', 100);
    expect(painel()?.textContent).toContain('Buscando');
    digitar('bol', 100);
    digitar('bolo');
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(buscar).toHaveBeenCalledWith('loja', 'bolo', { tamanho: 6 });
  });

  it('lists the products and links to the search page', () => {
    digitar('bolo ');
    const links = [...pagina.querySelectorAll('.sugestoes a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/loja/produto/bolo',
      '/loja/produto/bala',
      '/loja/busca?q=bolo',
    ]);
    expect(links[2].textContent).toContain('Ver tudo (9)');
  });

  it('does not search with a single letter and hides old suggestions', () => {
    digitar('bolo');
    digitar('b');
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(painel()).toBeNull();
  });

  it('keeps working after a failed search', () => {
    buscar.mockReturnValueOnce(throwError(() => new Error('API indisponível')));
    digitar('bolo');
    expect(painel()?.textContent).toContain('Não foi possível buscar agora');
    digitar('bala');
    expect(pagina.querySelectorAll('.sugestao').length).toBe(2);
  });

  it('opens the search page on submit', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    digitar(' pão & café ');
    pagina.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
    expect(navegar).toHaveBeenCalledWith(['/', 'loja', 'busca'], {
      queryParams: { q: 'pão & café' },
    });
    expect(painel()).toBeNull();
  });

  it('closes on Escape and when the customer clicks elsewhere', () => {
    campo().focus();
    digitar('bolo');
    tecla(campo(), 'ArrowDown');
    expect(document.activeElement).toBe(pagina.querySelector('.sugestao'));
    tecla(document.activeElement!, 'Escape');
    expect(painel()).toBeNull();
    expect(document.activeElement).toBe(campo());

    digitar('bala');
    expect(painel()).toBeTruthy();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    fixture.detectChanges();
    expect(painel()).toBeNull();
  });
});
