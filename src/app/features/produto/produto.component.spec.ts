import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja } from '../../models/loja.model';
import { Produto } from '../../models/produto.model';
import { AvaliacaoService } from '../../shared/avaliacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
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
    resumoAvaliacoes: 'Clientes elogiam o sabor e a qualidade.',
    avaliacoes: [
      {
        id: 'a1',
        autor: 'Cliente da loja',
        nota: 5,
        data: '2026-11-25T12:00:00',
        titulo: 'Muito bom!',
      },
      {
        id: 'a2',
        autor: 'Cliente da loja',
        nota: 4,
        data: '2026-11-18T12:00:00',
        titulo: 'Gostei bastante',
      },
    ],
    ativo: true,
  };
  const produtoRelacionado: Produto = {
    id: 'p2',
    lojaId: loja.id,
    nome: 'Bolo de cenoura',
    precoCentavos: 3500,
    ativo: true,
  };
  const adicionarAoCarrinho = jasmine.createSpy('adicionar');
  const notificarSucesso = jasmine.createSpy('sucesso');
  const notificarInformacao = jasmine.createSpy('informacao');
  const listarAvaliacoes = jasmine.createSpy('listar');

  beforeEach(async () => {
    adicionarAoCarrinho.calls.reset();
    adicionarAoCarrinho.and.returnValue(true);
    notificarSucesso.calls.reset();
    notificarInformacao.calls.reset();
    listarAvaliacoes.calls.reset();
    listarAvaliacoes.and.returnValue([
      {
        id: 'local-1',
        produtoId: 'p1',
        pedidoId: 'PED-1',
        autor: 'João',
        nota: 5,
        data: '2026-12-01T12:00:00.000Z',
        titulo: 'Compra verificada',
        comentario: 'Gostei muito.',
      },
    ]);
    await TestBed.configureTestingModule({
      imports: [ProdutoComponent],
      providers: [
        { provide: AuthService, useValue: { usuarioDoTenant: () => null } },
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: () => loja.slug },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ produtoId: produto.id })) },
        },
        {
          provide: ProdutoService,
          useValue: { listar: () => of([produto, produtoRelacionado]) },
        },
        { provide: AvaliacaoService, useValue: { listar: listarAvaliacoes } },
        {
          provide: CarrinhoService,
          useValue: { adicionar: adicionarAoCarrinho, quantidadeTotal: () => 0 },
        },
        {
          provide: NotificacaoService,
          useValue: {
            sucesso: notificarSucesso,
            informacao: notificarInformacao,
            erro: jasmine.createSpy('erro'),
          },
        },
        provideRouter([]),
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

  it('shows product reviews and related products without review controls', () => {
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('.secao-avaliacoes')?.textContent).toContain('Avaliações dos usuários');
    expect(page.querySelector('.secao-avaliacoes')?.textContent).toContain('Muito bom!');
    expect(page.querySelector('.secao-avaliacoes')?.textContent).toContain('Compra verificada');
    expect(page.querySelectorAll('.secao-avaliacoes .avaliacao').length).toBe(3);
    expect(page.querySelector('.secao-avaliacoes select')).toBeNull();
    expect(page.querySelector('.secao-avaliacoes button')).toBeNull();
    expect(page.querySelector('app-carousel-produto')).toBeTruthy();
  });

  it('adds the product to the cart and shows a success toast', () => {
    fixture.nativeElement.querySelector('.botao-carrinho')!.click();

    expect(adicionarAoCarrinho).toHaveBeenCalledWith(produto);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
  });

  it('does not add the product again and explains that quantity changes happen in the cart', () => {
    adicionarAoCarrinho.and.returnValue(false);

    fixture.nativeElement.querySelector('.botao-carrinho')!.click();

    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarInformacao).toHaveBeenCalledWith(
      'Este produto já está no carrinho. Altere a quantidade por lá.',
      'Carrinho',
    );
  });

  it('adds the product before navigating to the cart when buying now', async () => {
    const router = TestBed.inject(Router);
    const navegar = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    fixture.nativeElement.querySelector('.botao-comprar')!.click();
    await fixture.whenStable();

    expect(adicionarAoCarrinho).toHaveBeenCalledWith(produto);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'checkout', 'carrinho']);
  });
});
