import { CurrencyPipe } from '@angular/common';
import { Component, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { Pedido } from '../../../models/pedido.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EstoqueCarrinhoService } from '../carrinho/estoque-carrinho.service';
import { EnderecoService } from '../endereco/endereco.service';
import { PedidoService } from '../pedido.service';

@Component({
  selector: 'app-revisao-checkout',
  templateUrl: './revisao.component.html',
  styleUrls: ['./revisao.component.scss'],
  imports: [CurrencyPipe, HeaderComponent, RouterLink],
})
export class RevisaoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  private readonly enderecoService = inject(EnderecoService);
  private readonly pedidoService = inject(PedidoService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  private readonly estoque = inject(EstoqueCarrinhoService);

  protected readonly endereco = computed<Endereco | null>(() => {
    const id = this.enderecoService.selecionadoId();
    return this.enderecoService.enderecos().find((endereco) => endereco.id === id) ?? null;
  });
  protected readonly itens = this.carrinho.itens;
  protected readonly totalProdutos = computed(() => this.carrinho.totalExibicaoCentavos());
  protected readonly confirmacao = signal(false);
  private readonly pedidoPendente = signal<Pedido | null>(null);

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  constructor() {
    afterNextRender(() => this.estoque.conferir());
    effect(() => {
      const erro = this.enderecoService.erro();
      if (erro) this.notificacoes.erro(erro, 'Endereço');
      if (erro && this.enderecoService.erroStatus() === 401) {
        const slug = this.tenant.slug();
        if (slug) {
          const urlAtual = this.router.url;
          void this.router.navigate(['/', slug, 'login'], {
            queryParams: {
              returnUrl: urlAtual.startsWith(`/${slug}/`)
                ? urlAtual
                : `/${slug}/checkout/revisao`,
            },
          });
        }
      }
    });
  }

  alterarConfirmacao(evento: Event): void {
    this.confirmacao.set((evento.target as HTMLInputElement).checked);
  }

  async finalizar(): Promise<void> {
    const loja = this.tenant.loja();
    const endereco = this.endereco();
    const itens = this.itens();
    if (!loja || !endereco || itens.length === 0 || !this.confirmacao()) {
      this.notificacoes.aviso('Confirme os produtos e o endereço antes de finalizar o pedido.');
      return;
    }

    if (this.carrinho.temIndisponivel()) {
      this.notificacoes.aviso('Remova do carrinho os itens esgotados antes de finalizar o pedido.');
      return;
    }

    const pedidoExistente = this.pedidoPendente();
    const pedido = pedidoExistente ?? this.pedidoService.registrar({ loja, itens, endereco });
    if (!pedido) {
      this.notificacoes.erro('Não foi possível registrar o pedido. Tente novamente.');
      return;
    }
    if (!pedidoExistente) this.notificacoes.sucesso('Pedido registrado com sucesso.');
    this.pedidoPendente.set(pedido);

    try {
      const navegou = await this.router.navigate([
        '/',
        loja.slug,
        'checkout',
        'confirmacao',
        pedido.id,
      ]);
      if (!navegou) {
        this.notificacoes.erro(
          'O pedido foi registrado, mas não foi possível abrir a confirmação. Tente novamente.',
        );
        return;
      }

      this.carrinho.limpar();
      this.pedidoPendente.set(null);
    } catch (erro) {
      console.error('Não foi possível abrir a confirmação do pedido.', erro);
      this.notificacoes.erro(
        'O pedido foi registrado, mas não foi possível abrir a confirmação. Tente novamente.',
      );
    }
  }
}
