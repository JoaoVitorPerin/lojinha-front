import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TenantService } from '../../core/tenant/tenant.service';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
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
  const adicionados: Produto[] = [];
  const notificarSucesso = jasmine.createSpy('sucesso');

  beforeEach(async () => {
    notificarSucesso.calls.reset();
    await TestBed.configureTestingModule({
      imports: [CardProdutoComponent],
      providers: [{
        provide: CarrinhoService,
        useValue: { adicionar: (item: Produto) => adicionados.push(item) }
      }, {
        provide: TenantService,
        useValue: { slug: () => 'loja-teste' }
      }, {
        provide: NotificacaoService,
        useValue: { sucesso: notificarSucesso }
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

  it('adds the product to the cart and shows a success toast', () => {
    fixture.nativeElement.querySelector('button').click();

    expect(adicionados).toContain(produto);
    expect(notificarSucesso).toHaveBeenCalledWith('Produto adicionado ao carrinho.');
  });
});
