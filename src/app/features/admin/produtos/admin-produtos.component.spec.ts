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
  const URL_PRODUTOS = 'http://localhost:5002/api/tenants/padaria-do-ze/admin/products';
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
    http.expectOne(URL_PRODUTOS).flush([bolo]);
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

    const requisicao = http.expectOne(URL_PRODUTOS);
    expect(requisicao.request.method).toBe('POST');
    expect(requisicao.request.body).toEqual({
      nome: 'Sonho',
      categoriaId: 'c1',
      descricao: null,
      precoCentavos: 990,
      precoDescontoCentavos: null,
      imagemIds: [],
      ativo: true,
      isVestuario: false,
      tamanhos: [],
      estoque: null,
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

    const requisicao = http.expectOne(`${URL_PRODUTOS}/b1`);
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
    ['nome', '  '],
  ])('does not save when %s is "%s"', (campo, valor) => {
    carregarLista();
    clicar('Editar');
    preencher(campo, valor);
    clicar('Salvar produto');

    http.expectNone(`${URL_PRODUTOS}/b1`);
    expect(elemento.querySelector('small.erro')).toBeTruthy();
  });

  it('hides a product without changing its other data', () => {
    carregarLista();
    clicar('Desativar');
    const requisicao = http.expectOne(`${URL_PRODUTOS}/b1`);
    const { id, lojaId, imagemUrl, ...dados } = bolo;
    expect(requisicao.request.body).toEqual({ ...dados, ativo: false });
    requisicao.flush({ ...bolo, ativo: false });
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Oculto na loja');
  });

  function escolherArquivos(...arquivos: File[]): void {
    const campo = elemento.querySelector('#imagens') as HTMLInputElement;
    Object.defineProperty(campo, 'files', { value: arquivos, configurable: true });
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function simularPrevias() {
    let numero = 0;
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++numero}`);
    return vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  }

  const foto = (nome: string, type = 'image/png') => new File(['x'], nome, { type });
  const imagem = (id: string) => ({ id, url: `/${id}.webp`, miniaturaUrl: `/${id}-mini.webp` });

  it('uploads new images before saving, keeps the order and does not resend them on retry', () => {
    const revogar = simularPrevias();
    carregarCategorias();
    http.expectOne(URL_PRODUTOS).flush([{ ...bolo, imagens: [imagem('i1'), imagem('i2')] }]);
    fixture.detectChanges();
    clicar('Editar');
    clicar('Remover');
    escolherArquivos(foto('a.png'), foto('b.png'));
    (
      [
        ...elemento.querySelectorAll('[aria-label="Tornar a imagem 3 a principal"]'),
      ][0] as HTMLElement
    ).click();
    fixture.detectChanges();
    http.expectNone(`${URL_PRODUTOS}/images`);
    clicar('Salvar produto');

    for (const [nome, id] of [
      ['b.png', 'n1'],
      ['a.png', 'n2'],
    ]) {
      const envio = http.expectOne(`${URL_PRODUTOS}/images`);
      expect(((envio.request.body as FormData).get('arquivo') as File).name).toBe(nome);
      envio.flush(imagem(id));
    }
    http.expectOne(`${URL_PRODUTOS}/b1`).flush(null, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(revogar).not.toHaveBeenCalled();

    clicar('Salvar produto');
    const gravacao = http.expectOne(`${URL_PRODUTOS}/b1`);
    expect(gravacao.request.body.imagemIds).toEqual(['n1', 'i2', 'n2']);
    gravacao.flush(bolo);
    expect(revogar).toHaveBeenCalledTimes(2);
  });

  it('does not save the product when an image upload fails', () => {
    simularPrevias();
    carregarLista();
    clicar('Editar');
    escolherArquivos(foto('a.png'));
    clicar('Salvar produto');
    http
      .expectOne(`${URL_PRODUTOS}/images`)
      .flush(null, { status: 502, statusText: 'Bad Gateway' });
    fixture.detectChanges();

    http.expectNone(`${URL_PRODUTOS}/b1`);
    expect(elemento.querySelectorAll('.imagens-formulario li')).toHaveLength(1);
  });

  it('rejects unsupported files and more than eight images', () => {
    simularPrevias();
    carregarLista();
    clicar('Editar');
    escolherArquivos(foto('a.svg', 'image/svg+xml'));
    expect(elemento.querySelectorAll('.imagens-formulario li')).toHaveLength(0);
    escolherArquivos(...Array.from({ length: 9 }, (_, i) => foto(`${i}.png`)));
    expect(elemento.querySelectorAll('.imagens-formulario li')).toHaveLength(8);
    expect(TestBed.inject(NotificacaoService).erro).toHaveBeenCalledTimes(2);
  });

  it('returns to login when the access was removed', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    carregarCategorias();
    http.expectOne(URL_PRODUTOS).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(navegar).toHaveBeenCalledWith(['/', 'padaria-do-ze', 'admin', 'login']);
  });

  it('requires sizes with stock for clothing and sends them in order', () => {
    carregarLista();
    clicar('Editar');
    (elemento.querySelector('#vestuario') as HTMLInputElement).click();
    fixture.detectChanges();
    clicar('Salvar produto');
    expect(elemento.querySelector('fieldset .erro')?.textContent).toContain('ao menos um tamanho');

    clicar('M');
    clicar('P');
    preencher('outro-tamanho', '38/40');
    clicar('Adicionar');
    const quantidades = [...elemento.querySelectorAll<HTMLInputElement>('[type="number"]')];
    expect(quantidades.map((campo) => campo.getAttribute('aria-label')?.split(' ').pop())).toEqual([
      'P',
      'M',
      '38/40',
    ]);
    clicar('Salvar produto');
    http.expectNone(`${URL_PRODUTOS}/b1`);

    ['2', '0', '7'].forEach((valor, indice) => {
      quantidades[indice].value = valor;
      quantidades[indice].dispatchEvent(new Event('input'));
    });
    fixture.detectChanges();
    clicar('Salvar produto');
    const { request } = http.expectOne(`${URL_PRODUTOS}/b1`);
    expect(request.body.isVestuario).toBe(true);
    expect(request.body.tamanhos).toEqual([
      { nome: 'P', quantidade: 2 },
      { nome: 'M', quantidade: 0 },
      { nome: '38/40', quantidade: 7 },
    ]);
  });

  it('tells the API the stock seen before the edit, to keep sales made meanwhile', () => {
    carregarCategorias();
    http
      .expectOne(URL_PRODUTOS)
      .flush([{ ...bolo, isVestuario: true, tamanhos: [{ nome: 'P', quantidade: 5 }] }]);
    fixture.detectChanges();
    clicar('Editar');
    clicar('M');
    const quantidades = elemento.querySelectorAll<HTMLInputElement>('[type="number"]');
    quantidades[1].value = '2';
    quantidades[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();
    clicar('Salvar produto');

    expect(http.expectOne(`${URL_PRODUTOS}/b1`).request.body.tamanhos).toEqual([
      { nome: 'P', quantidade: 5, quantidadeAnterior: 5 },
      { nome: 'M', quantidade: 2 },
    ]);
  });

  it('saves the stock of a common product and keeps an invalid value from being sent', () => {
    carregarCategorias();
    http.expectOne(URL_PRODUTOS).flush([{ ...bolo, estoque: 5 }]);
    fixture.detectChanges();
    expect(elemento.querySelector('.resumo-produto')?.textContent).toContain('5 unidade(s)');
    clicar('Editar');
    preencher('estoque', '1,5');
    clicar('Salvar produto');
    http.expectNone(`${URL_PRODUTOS}/b1`);
    expect(elemento.querySelector('.campo-estoque .erro')).toBeTruthy();

    preencher('estoque', '8');
    clicar('Salvar produto');
    const primeira = http.expectOne(`${URL_PRODUTOS}/b1`);
    expect(primeira.request.body).toMatchObject({ estoque: 8, estoqueAnterior: 5 });
    primeira.flush({ ...bolo, estoque: 8 });
    fixture.detectChanges();

    clicar('Editar');
    preencher('estoque', '');
    clicar('Salvar produto');
    const { body } = http.expectOne(`${URL_PRODUTOS}/b1`).request;
    expect(body.estoque).toBeNull();
    expect(body).not.toHaveProperty('estoqueAnterior');
  });
});
