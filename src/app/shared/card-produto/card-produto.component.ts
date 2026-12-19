import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TenantService } from '../../core/tenant/tenant.service';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { Produto } from '../../models/produto.model';
import { NotificacaoService } from '../notificacao.service';

@Component({
  selector: 'app-card-produto',
  templateUrl: './card-produto.component.html',
  styleUrls: ['./card-produto.component.scss'],
  imports: [
    ButtonModule,
    CurrencyPipe,
    RouterLink,
  ]
})
export class CardProdutoComponent {
  produto = model.required<Produto>();
  protected readonly tenant = inject(TenantService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly notificacoes = inject(NotificacaoService);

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
    this.notificacoes.sucesso('Produto adicionado ao carrinho.');
  }
}
