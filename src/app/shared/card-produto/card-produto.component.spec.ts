import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { Produto } from '../../models/produto.model';
import { TenantService } from '../../core/tenant/tenant.service';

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
  const adicionados: Produto[] = [];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardProdutoComponent],
      providers: [{
        provide: CarrinhoService,
        useValue: { adicionar: (item: Produto) => adicionados.push(item) }
      }, {
        provide: TenantService,
        useValue: { slug: () => 'loja-teste' }
      }, provideRouter([])]
    }).compileComponents();
  });

  beforeEach(() => {
    adicionados.length = 0;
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

  it('adds the product to the cart when the button is clicked', () => {
    fixture.nativeElement.querySelector('button').click();

    expect(adicionados).toContain(produto);
  });
});
