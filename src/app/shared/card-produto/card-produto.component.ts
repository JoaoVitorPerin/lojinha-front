import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, model } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { CarrinhoService } from '../../features/carrinho/carrinho.service';
import { Produto } from '../../models/produto.model';

@Component({
  selector: 'app-card-produto',
  templateUrl: './card-produto.component.html',
  styleUrls: ['./card-produto.component.scss'],
  imports: [
    ButtonModule,
    CurrencyPipe,
  ]
})
export class CardProdutoComponent {
  produto = model.required<Produto>();
  private readonly carrinho = inject(CarrinhoService);

  protected readonly oferta = computed(() => {
    const produto = this.produto();
    const precoDesconto = produto.precoDescontoCentavos;

    if (
      produto.precoCentavos <= 0 ||
      precoDesconto === undefined ||
      !Number.isInteger(precoDesconto) ||
      precoDesconto < 0 ||
      precoDesconto >= produto.precoCentavos
    ) {
      return null;
    }

    return {
      precoOriginalCentavos: produto.precoCentavos,
      precoDescontoCentavos: precoDesconto,
      percentual: Math.round((1 - precoDesconto / produto.precoCentavos) * 100),
    };
  });

  adicionarAoCarrinho(): void {
    this.carrinho.adicionar(this.produto());
  }
}
