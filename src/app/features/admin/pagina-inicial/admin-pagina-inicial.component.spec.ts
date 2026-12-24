import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminPaginaInicialComponent } from './admin-pagina-inicial.component';

describe('AdminPaginaInicialComponent', () => {
  const API = 'http://localhost:5002/api/tenants/loja';
  const produtos = ['p1', 'p2', 'p3'].map((id) => ({
    id,
    lojaId: 'l1',
    nome: `Produto ${id}`,
    precoCentavos: 100,
    ativo: id !== 'p3',
  }));
  const pagina = {
    banners: [{ imagemId: 'i1', imagemUrl: '/i1.webp', titulo: 'Verão' }],
    beneficios: [{ icone: 'pi-star', titulo: 'Qualidade', subtitulo: null }],
    carrosseis: [
      { titulo: 'Favoritos', tipo: 'selecionados', produtoIds: ['p1', 'apagado', 'p2'] },
    ],
  };
  let fixture: ComponentFixture<AdminPaginaInicialComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TenantService, useValue: { slug: signal('loja') } },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn(), erro: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminPaginaInicialComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function carregar(): void {
    http.expectOne(`${API}/home`).flush(pagina);
    http.expectOne(`${API}/admin/products`).flush(produtos);
    fixture.detectChanges();
  }

  function clicar(seletor: string): void {
    elemento.querySelector<HTMLButtonElement>(seletor)!.click();
    fixture.detectChanges();
  }

  function adicionar(texto: string): void {
    [...elemento.querySelectorAll('button')]
      .find((botao) => botao.textContent?.includes(texto))!
      .click();
    fixture.detectChanges();
  }

  function preencher(id: string, valor: string, evento = 'input'): void {
    const campo = elemento.querySelector(`#${id}`) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event(evento, { bubbles: true }));
    fixture.detectChanges();
  }

  it('saves everything in the edited order, uploading only new images and only once', () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:1');
    const revogar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    carregar();

    const campo = elemento.querySelector('#novos-banners') as HTMLInputElement;
    const arquivo = new File(['x'], 'novo.png', { type: 'image/png' });
    Object.defineProperty(campo, 'files', { value: [arquivo], configurable: true });
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    preencher('banner-titulo-1', ' Novo ');
    clicar('[aria-label="Mover para cima: banner 2"]');

    adicionar('Adicionar benefício');
    preencher('beneficio-icone-1', 'pi-qrcode', 'change');
    preencher('beneficio-titulo-1', 'Pix');
    preencher('beneficio-subtitulo-1', 'Na hora');

    clicar('[aria-label="Mover para baixo: Produto p1"]');
    preencher('carrossel-produto-0', 'p3', 'change');
    adicionar('Adicionar carrossel');
    preencher('carrossel-titulo-1', 'Promo');
    preencher('carrossel-tipo-1', 'ofertas', 'change');

    clicar('[type="submit"]');
    http
      .expectOne(`${API}/admin/products/images`)
      .flush({ id: 'i2', url: '/i2.webp', miniaturaUrl: '/i2-mini.webp' });
    http.expectOne(`${API}/admin/home`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();

    clicar('[type="submit"]');
    const gravacao = http.expectOne(`${API}/admin/home`);
    expect(gravacao.request.method).toBe('PUT');
    expect(gravacao.request.body).toEqual({
      banners: [
        { titulo: 'Novo', imagemId: 'i2' },
        { titulo: 'Verão', imagemId: 'i1' },
      ],
      beneficios: [
        { icone: 'pi-star', titulo: 'Qualidade' },
        { icone: 'pi-qrcode', titulo: 'Pix', subtitulo: 'Na hora' },
      ],
      carrosseis: [
        { titulo: 'Favoritos', tipo: 'selecionados', produtoIds: ['p2', 'p1', 'p3'] },
        { titulo: 'Promo', tipo: 'ofertas', produtoIds: [] },
      ],
    });
    expect(revogar).not.toHaveBeenCalled();
    gravacao.flush(pagina);
    expect(revogar).toHaveBeenCalledWith('blob:1');
  });

  it('requires titles and at least one product in a chosen carousel', () => {
    carregar();
    preencher('banner-titulo-0', ' ');
    clicar('[aria-label="Remover: Produto p1"]');
    clicar('[aria-label="Remover: Produto p2"]');
    clicar('[type="submit"]');
    expect([...elemento.querySelectorAll('small.erro')].map((erro) => erro.textContent)).toEqual([
      'Informe o título do banner.',
      'Escolha ao menos um produto.',
    ]);
  });

  it('does not open the form when the saved page could not be loaded', () => {
    http.expectOne(`${API}/admin/products`).flush(produtos);
    http.expectOne(`${API}/home`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(elemento.querySelector('form')).toBeNull();
    expect(elemento.textContent).toContain('Tentar novamente');
  });
});
