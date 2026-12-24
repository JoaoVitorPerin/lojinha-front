import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja } from '../../models/loja.model';
import { Produto } from '../../models/produto.model';
import { AvaliacaoService } from '../../shared/avaliacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { CategoriaService } from '../catalogo/categoria.service';
import { ProdutoService } from '../catalogo/produto.service';
import { NotificacaoService } from '../../shared/notificacao.service';
import { ProdutoComponent } from './produto.component';

describe('ProdutoComponent', () => {
  let fixture: ComponentFixture<ProdutoComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const produto: Produto = {
    id: 'p1',
    lojaId: loja.id,
    nome: 'Pão francês',
    precoCentavos: 2490,
    precoDescontoCentavos: 1890,
    imagemUrl: '/pao.jpg',
    ativo: true,
  };
  const produtoRelacionado: Produto = {
    id: 'p2',
    lojaId: loja.id,
    nome: 'Bolo de cenoura',
    precoCentavos: 3500,
    ativo: true,
  };
  const avaliacao = { id: 'a1', nota: 5, data: '2026-11-25T12:00:00Z', titulo: 'Muito bom!' };
  const adicionarAoCarrinho = vi.fn();
  const notificarSucesso = vi.fn();
  const notificarInformacao = vi.fn();
  const listarAvaliacoes = vi.fn();

  let produtos: BehaviorSubject<Produto[]>;

  beforeEach(async () => {
    produtos = new BehaviorSubject([produto, produtoRelacionado]);
    adicionarAoCarrinho.mockReset();
    adicionarAoCarrinho.mockReturnValue(true);
    notificarSucesso.mockReset();
    notificarInformacao.mockReset();
    listarAvaliacoes.mockReset();
    listarAvaliacoes.mockImplementation((_slug, _id, antes) =>
      of(
        antes
          ? { itens: [{ ...avaliacao, id: 'a2', titulo: 'Bom' }], temMais: false, total: 2, media: 4.5 }
          : { itens: [avaliacao], temMais: true, total: 2, media: 4.5 },
      ),
    );
    await TestBed.configureTestingModule({
      imports: [ProdutoComponent],
      providers: [
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: () => loja.slug },
        },
        {
          provide: ProdutoService,
          useValue: { listar: () => produtos },
        },
        { provide: AvaliacaoService, useValue: { listar: listarAvaliacoes } },
        {
          provide: CarrinhoService,
          useValue: { adicionar: adicionarAoCarrinho, itens: () => [], quantidadeTotal: () => 0 },
        },
        {
          provide: NotificacaoService,
          useValue: {
            sucesso: notificarSucesso,
            informacao: notificarInformacao,
            erro: vi.fn(),
          },
        },
        { provide: CategoriaService, useValue: { listar: () => of([]) } },
        provideRouter([]),
        // Depois de provideRouter, que também registra um ActivatedRoute.
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ produtoId: produto.id })) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProdutoComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('shows product details and the tenant seller', () => {
    expect(fixture.nativeElement.textContent).toContain(produto.nome);
    expect(fixture.nativeElement.textContent).toContain(loja.nome);
    expect(fixture.nativeElement.querySelector('.etiqueta-desconto')?.textContent).toContain('-24%');
  });

  it('shows the average of all reviews and loads the next ones', () => {
    const secao = (fixture.nativeElement as HTMLElement).querySelector('.secao-avaliacoes')!;
    expect(secao.textContent).toContain('2 avaliações');
    expect(secao.textContent).toContain('Cliente anônimo');
    expect(secao.querySelectorAll('.avaliacao')).toHaveLength(1);

    secao.querySelector<HTMLButtonElement>('.mais-avaliacoes')!.click();
    fixture.detectChanges();
    expect(listarAvaliacoes).toHaveBeenLastCalledWith(loja.slug, 'p1', 'a1');
    expect(secao.querySelectorAll('.avaliacao')).toHaveLength(2);
    expect(secao.querySelector('.mais-avaliacoes')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-carousel-produto')).toBeTruthy();
  });

  it('keeps the page working when the reviews fail and allows trying again', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const secao = (fixture.nativeElement as HTMLElement).querySelector('.secao-avaliacoes')!;
    const botao = () => secao.querySelector<HTMLButtonElement>('.mais-avaliacoes');
    listarAvaliacoes.mockReturnValueOnce(throwError(() => new Error('sem rede')));
    botao()!.click();
    fixture.detectChanges();
    expect(secao.textContent).toContain('Não foi possível carregar as avaliações.');
    expect(secao.querySelectorAll('.avaliacao')).toHaveLength(1);
    botao()!.click();
    fixture.detectChanges();
    expect(secao.querySelectorAll('.avaliacao')).toHaveLength(2);
  });

  it('switches the main image and ignores the choice when the product has other images', () => {
    const imagem = (id: string) => ({ id, url: `/${id}.webp`, miniaturaUrl: `/${id}-mini.webp` });
    const page = fixture.nativeElement as HTMLElement;
    const principal = () => page.querySelector('.imagem-produto-principal img')?.getAttribute('src');
    expect(principal()).toBe('/pao.jpg');

    produtos.next([{ ...produto, imagens: [imagem('i1'), imagem('i2')] }]);
    fixture.detectChanges();
    expect(principal()).toBe('/i1.webp');
    const miniaturas = page.querySelectorAll<HTMLButtonElement>('.miniatura');
    expect(miniaturas).toHaveLength(2);
    miniaturas[1].click();
    fixture.detectChanges();
    expect(principal()).toBe('/i2.webp');
    expect(miniaturas[1].getAttribute('aria-pressed')).toBe('true');

    produtos.next([{ ...produto, imagens: [imagem('i3')] }]);
    fixture.detectChanges();
    expect(principal()).toBe('/i3.webp');
  });

  it('adds the product to the cart and shows a success toast', () => {
    fixture.nativeElement.querySelector('.botao-carrinho')!.click();

    expect(adicionarAoCarrinho).toHaveBeenCalledWith(produto, undefined);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
  });

  it('does not add the product again and explains that quantity changes happen in the cart', () => {
    adicionarAoCarrinho.mockReturnValue(false);

    fixture.nativeElement.querySelector('.botao-carrinho')!.click();

    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarInformacao).toHaveBeenCalledWith(
      'Este produto já está no carrinho. Altere a quantidade por lá.',
      'Carrinho',
    );
  });

  it('adds the product before navigating to the cart when buying now', async () => {
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockReturnValue(Promise.resolve(true));

    fixture.nativeElement.querySelector('.botao-comprar')!.click();
    await fixture.whenStable();

    expect(adicionarAoCarrinho).toHaveBeenCalledWith(produto, undefined);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'carrinho']);
  });

  it('requires an available size for clothing and shows its stock', () => {
    const page = fixture.nativeElement as HTMLElement;
    const roupa: Produto = {
      ...produto,
      isVestuario: true,
      tamanhos: [
        { nome: 'P', quantidade: 0 },
        { nome: 'M', quantidade: 3 },
      ],
    };
    produtos.next([roupa]);
    fixture.detectChanges();
    const opcoes = page.querySelectorAll<HTMLInputElement>('.opcoes-tamanho input');
    expect([...opcoes].map(({ disabled }) => disabled)).toEqual([true, false]);

    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    page.querySelector<HTMLButtonElement>('.botao-comprar')!.click();
    fixture.detectChanges();
    expect(adicionarAoCarrinho).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
    expect(page.querySelector('.falta-tamanho')?.textContent).toContain('Escolha um tamanho');

    opcoes[1].click();
    fixture.detectChanges();
    expect(page.querySelector('.disponivel-tamanho')?.textContent).toContain('3 unidades');
    page.querySelector<HTMLButtonElement>('.botao-carrinho')!.click();
    expect(adicionarAoCarrinho).toHaveBeenCalledWith(roupa, { nome: 'M', quantidade: 3 });
  });

  it('blocks the purchase when every size is sold out', () => {
    const page = fixture.nativeElement as HTMLElement;
    produtos.next([{ ...produto, isVestuario: true, tamanhos: [{ nome: 'Único', quantidade: 0 }] }]);
    fixture.detectChanges();
    expect(page.querySelector<HTMLButtonElement>('.botao-comprar')!.disabled).toBe(true);
    expect(page.querySelector('.botao-carrinho')).toBeNull();
  });

  it('shows the stock of a common product and blocks it when sold out', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('.estoque-produto')).toBeNull();
    produtos.next([{ ...produto, estoque: 4 }]);
    fixture.detectChanges();
    expect(page.querySelector('.estoque-produto')?.textContent).toContain('4 unidades');
    produtos.next([{ ...produto, estoque: 0 }]);
    fixture.detectChanges();
    expect(page.querySelector<HTMLButtonElement>('.botao-comprar')!.disabled).toBe(true);
  });
});
