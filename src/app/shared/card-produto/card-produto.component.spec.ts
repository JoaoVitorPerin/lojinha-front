import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TenantService } from '../../core/tenant/tenant.service';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { Produto } from '../../models/produto.model';
import { NotificacaoService } from '../notificacao.service';
import { CardProdutoComponent } from './card-produto.component';

describe('CardProdutoComponent', () => {
  let component: CardProdutoComponent;
  let fixture: ComponentFixture<CardProdutoComponent>;
  const produto: Produto = {
    id: 'produto-1',
    lojaId: 'loja-1',
    nome: 'Produto de teste',
    precoCentavos: 1000,
    ativo: true
  };
  const itensCarrinho = signal<ItemCarrinho[]>([]);
  const adicionarProduto = (item: Produto): boolean => {
    if (itensCarrinho().some((existente) => existente.produtoId === item.id)) return false;
    itensCarrinho.update((itens) => [
      ...itens,
      {
        produtoId: item.id,
        nome: item.nome,
        precoCentavos: item.precoCentavos,
        imagemUrl: item.imagemUrl,
        quantidade: 1,
      },
    ]);
    return true;
  };
  const adicionarAoCarrinho = vi.fn().mockImplementation(adicionarProduto);
  const removerDoCarrinho = vi.fn().mockImplementation((produtoId: string) => {
    itensCarrinho.update((itens) => itens.filter((item) => item.produtoId !== produtoId));
  });
  const notificarSucesso = vi.fn();
  const notificarInformacao = vi.fn();

  beforeEach(async () => {
    itensCarrinho.set([]);
    adicionarAoCarrinho.mockReset();
    adicionarAoCarrinho.mockImplementation(adicionarProduto);
    removerDoCarrinho.mockClear();
    notificarSucesso.mockReset();
    notificarInformacao.mockReset();
    await TestBed.configureTestingModule({
      imports: [CardProdutoComponent],
      providers: [{
        provide: CarrinhoService,
        useValue: {
          adicionar: adicionarAoCarrinho,
          remover: removerDoCarrinho,
          itens: itensCarrinho,
        }
      }, {
        provide: TenantService,
        useValue: { slug: () => 'loja-teste' }
      }, {
        provide: NotificacaoService,
        useValue: { sucesso: notificarSucesso, informacao: notificarInformacao }
      }, provideRouter([])]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CardProdutoComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('produto', produto);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the original price and discount percentage for sale items', () => {
    fixture.componentRef.setInput('produto', { ...produto, precoDescontoCentavos: 800 });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('-20%');
    expect(fixture.nativeElement.querySelector('.produto-preco-antigo')).toBeTruthy();
  });

  it('adds the product to the cart and shows a success toast', () => {
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();

    expect(adicionarAoCarrinho).toHaveBeenCalledWith(produto);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
    expect(fixture.nativeElement.querySelector('.produto-adicionar .pi-trash')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.produto-adicionar').textContent).toContain(
      'Remover do carrinho',
    );
    expect(fixture.nativeElement.querySelector('.produto-adicionar').disabled).toBe(false);
  });

  it('shows the remove action for a product already in the cart', () => {
    itensCarrinho.set([
      {
        produtoId: produto.id,
        nome: produto.nome,
        precoCentavos: produto.precoCentavos,
        quantidade: 1,
      },
    ]);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.produto-adicionar');
    expect(button.textContent).toContain('Remover do carrinho');
    expect(button.disabled).toBe(false);
  });

  it('removes the product when the button is clicked again', () => {
    const button = fixture.nativeElement.querySelector('.produto-adicionar');
    button.click();
    fixture.detectChanges();

    button.click();
    fixture.detectChanges();

    expect(removerDoCarrinho).toHaveBeenCalledWith(produto.id);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto removido do carrinho.', 'Carrinho');
    expect(button.textContent).toContain('Adicionar ao carrinho');
    expect(button.querySelector('.pi-shopping-cart')).toBeTruthy();
  });

  it('does not add the product again and explains that quantity changes happen in the cart', () => {
    adicionarAoCarrinho.mockReturnValue(false);

    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();

    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarInformacao).toHaveBeenCalledWith(
      'Este produto já está no carrinho. Altere a quantidade por lá.',
      'Carrinho',
    );
    expect(fixture.nativeElement.querySelector('.produto-adicionar .pi-shopping-cart')).toBeTruthy();
  });

  it('sends clothing to the product page to choose the size', () => {
    fixture.componentRef.setInput('produto', { ...produto, isVestuario: true });
    fixture.detectChanges();
    const acao = fixture.nativeElement.querySelector('.produto-adicionar');
    expect(acao.getAttribute('href')).toBe('/loja-teste/produto/produto-1');
    expect(acao.textContent).toContain('Escolher tamanho');

    fixture.componentRef.setInput('produto', {
      ...produto,
      isVestuario: true,
      tamanhos: [{ nome: 'M', quantidade: 0 }],
    });
    fixture.detectChanges();
    expect(acao.textContent).toContain('Esgotado');
  });

  it('shows a sold out product without the add button, but lets it leave the cart', () => {
    fixture.componentRef.setInput('produto', { ...produto, estoque: 0 });
    fixture.detectChanges();
    const acao = () => fixture.nativeElement.querySelector('.produto-adicionar');
    expect(acao().tagName).toBe('A');
    expect(acao().textContent).toContain('Esgotado');

    adicionarProduto(produto);
    fixture.detectChanges();
    expect(acao().textContent).toContain('Remover do carrinho');
  });
});
