import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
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
  const adicionarAoCarrinho = jasmine.createSpy('adicionar').and.callFake(adicionarProduto);
  const removerDoCarrinho = jasmine.createSpy('remover').and.callFake((produtoId: string) => {
    itensCarrinho.update((itens) => itens.filter((item) => item.produtoId !== produtoId));
  });
  const notificarSucesso = jasmine.createSpy('sucesso');
  const notificarInformacao = jasmine.createSpy('informacao');

  beforeEach(async () => {
    itensCarrinho.set([]);
    adicionarAoCarrinho.calls.reset();
    adicionarAoCarrinho.and.callFake(adicionarProduto);
    removerDoCarrinho.calls.reset();
    notificarSucesso.calls.reset();
    notificarInformacao.calls.reset();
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
    adicionarAoCarrinho.and.returnValue(false);

    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();

    expect(notificarSucesso).not.toHaveBeenCalled();
    expect(notificarInformacao).toHaveBeenCalledWith(
      'Este produto já está no carrinho. Altere a quantidade por lá.',
      'Carrinho',
    );
    expect(fixture.nativeElement.querySelector('.produto-adicionar .pi-shopping-cart')).toBeTruthy();
  });
});
