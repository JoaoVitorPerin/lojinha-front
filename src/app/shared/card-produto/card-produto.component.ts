import { CurrencyPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, model, signal } from '@angular/core';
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
  protected readonly produtoNoCarrinho = computed(() =>
    this.carrinho.itens().some((item) => item.produtoId === this.produto().id),
  );
  /** Falso também quando a lista não informa os tamanhos, como na busca. */
  protected readonly esgotado = computed(() => {
    const { isVestuario, tamanhos, estoque } = this.produto();
    if (!isVestuario) return estoque === 0;
    return tamanhos?.every(({ quantidade }) => quantidade === 0) ?? false;
  });
  /** Vestuário e produto esgotado levam à página do produto; o que já está no carrinho pode sair. */
  protected readonly mostrarLink = computed(
    () => this.produto().isVestuario || (this.esgotado() && !this.produtoNoCarrinho()),
  );
  protected readonly animandoAcao = signal(false);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);
  private timerAnimacao: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.timerAnimacao !== null) clearTimeout(this.timerAnimacao);
    });
  }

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

  alternarCarrinho(): void {
    const produto = this.produto();

    if (this.produtoNoCarrinho()) {
      this.carrinho.remover(produto.id);
      this.notificacoes.sucesso('Produto removido do carrinho.', 'Carrinho');
      this.animarAcao();
      return;
    }

    if (!this.carrinho.adicionar(produto)) {
      this.notificacoes.informacao(
        'Este produto já está no carrinho. Altere a quantidade por lá.',
        'Carrinho',
      );
      return;
    }

    this.notificacoes.sucesso('Produto adicionado ao carrinho.');
    this.animarAcao();
  }

  private animarAcao(): void {
    this.animandoAcao.set(true);
    if (this.timerAnimacao !== null) clearTimeout(this.timerAnimacao);
    this.timerAnimacao = setTimeout(() => {
      this.animandoAcao.set(false);
      this.timerAnimacao = null;
    }, 420);
  }
}
