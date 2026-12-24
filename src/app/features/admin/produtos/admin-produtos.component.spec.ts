import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminProdutosComponent } from './admin-produtos.component';

describe('AdminProdutosComponent', () => {
  const URL = 'http://localhost:5002/api/tenants/padaria-do-ze/admin/products';
  const bolo = {
    id: 'b1',
    categoriaId: 'c1',
    lojaId: 'l1',
    nome: 'Bolo',
    descricao: null,
    precoCentavos: 3500,
    precoDescontoCentavos: 3000,
    imagemUrl: null,
    ativo: true,
  };
  let fixture: ComponentFixture<AdminProdutosComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TenantService, useValue: { slug: signal('padaria-do-ze') } },
        { provide: NotificacaoService, useValue: { sucesso: vi.fn(), erro: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminProdutosComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function carregarCategorias(): void {
    http
      .expectOne('http://localhost:5002/api/tenants/padaria-do-ze/categories')
      .flush([{ id: 'c1', nome: 'Doces', slug: 'doces', posicaoMenu: null }]);
  }

  function carregarLista(): void {
    carregarCategorias();
    http.expectOne(URL).flush([bolo]);
    fixture.detectChanges();
  }

  function clicar(texto: string): void {
    const botao = [...elemento.querySelectorAll('button')].find(
      (candidato) => candidato.textContent?.trim() === texto,
    );
    botao!.click();
    fixture.detectChanges();
  }

  function preencher(id: string, valor: string): void {
    const campo = elemento.querySelector(`#${id}`) as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  }

  it('creates a product with integer cents and shows it first', () => {
    carregarLista();
    clicar('Novo produto');
    preencher('nome', ' Sonho ');
    preencher('preco', '9,90');
    const categoria = elemento.querySelector('#categoria') as HTMLSelectElement;
    categoria.value = 'c1';
    categoria.dispatchEvent(new Event('change'));
    clicar('Salvar produto');

    const requisicao = http.expectOne(URL);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual({
      nome: 'Sonho',
      categoriaId: 'c1',
      descricao: null,
      precoCentavos: 990,
      precoDescontoCentavos: null,
      imagemUrl: null,
      ativo: true,
    });
    requisicao.flush({ ...requisicao.request.body, id: 's1', lojaId: 'l1' });
    fixture.detectChanges();

    const nomes = [...elemento.querySelectorAll('li strong')].map((nome) => nome.textContent);
    expect(nomes).toEqual(['Sonho', 'Bolo']);
  });

  it('loads the product for editing and keeps the form open when saving fails', () => {
    carregarLista();
    clicar('Editar');
    expect((elemento.querySelector('#preco') as HTMLInputElement).value).toBe('35,00');
    preencher('preco-desconto', '');
    clicar('Salvar produto');

    const requisicao = http.expectOne(`${URL}/b1`);
    expect(requisicao.request.method).toBe('PUT');
    expect(requisicao.request.body.precoDescontoCentavos).toBeNull();
    requisicao.flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(elemento.querySelector('form')).toBeTruthy();
  });

  it.each([
    ['preco', 'abc'],
    ['preco-desconto', '35,00'],
    ['preco-desconto', '0'],
    ['imagem', 'javascript:alert(1)'],
    ['nome', '  '],
  ])('does not save when %s is "%s"', (campo, valor) => {
    carregarLista();
    clicar('Editar');
    preencher(campo, valor);
    clicar('Salvar produto');

    http.expectNone(`${URL}/b1`);
    expect(elemento.querySelector('small.erro')).toBeTruthy();
  });

  it('hides a product without changing its other data', () => {
    carregarLista();
    clicar('Desativar');
    const requisicao = http.expectOne(`${URL}/b1`);
    const { id, lojaId, ...dados } = bolo;
    expect(requisicao.request.body).toEqual({ ...dados, ativo: false });
    requisicao.flush({ ...bolo, ativo: false });
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Oculto na loja');
  });

  it('returns to login when the access was removed', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    carregarCategorias();
    http.expectOne(URL).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(navegar).toHaveBeenCalledWith(['/', 'padaria-do-ze', 'admin', 'login']);
  });
});
