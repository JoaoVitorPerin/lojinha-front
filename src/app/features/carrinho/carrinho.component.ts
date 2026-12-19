import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TenantService } from '../../core/tenant/tenant.service';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { HeaderComponent } from '../../shared/header/header.component';
import { CarrinhoService } from './carrinho.service';

@Component({
  selector: 'app-carrinho',
  templateUrl: './carrinho.component.html',
  styleUrls: ['./carrinho.component.scss'],
  imports: [CurrencyPipe, HeaderComponent, RouterLink],
})
export class CarrinhoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly mensagemCheckout = signal('');

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  alterarQuantidade(item: ItemCarrinho, quantidade: number): void {
    this.carrinho.alterarQuantidade(item.produtoId, quantidade);
  }

  continuar(): void {
    if (this.carrinho.quantidadeTotal() > 0) {
      this.mensagemCheckout.set('As próximas etapas de checkout ainda não estão disponíveis.');
    }
  }
}
