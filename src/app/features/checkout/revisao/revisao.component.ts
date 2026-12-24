import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessaoClienteService } from '../../../core/auth/sessao-cliente.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { Pedido } from '../../../models/pedido.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EstoqueCarrinhoService } from '../carrinho/estoque-carrinho.service';
import { CupomComponent } from '../cupom/cupom.component';
import { CupomService } from '../cupom/cupom.service';
import { EnderecoService } from '../endereco/endereco.service';
import { PedidoService } from '../pedido.service';

@Component({
  selector: 'app-revisao-checkout',
  templateUrl: './revisao.component.html',
  styleUrls: ['./revisao.component.scss'],
  imports: [CupomComponent, CurrencyPipe, HeaderComponent, RouterLink],
})
export class RevisaoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly cupom = inject(CupomService);
  private readonly enderecoService = inject(EnderecoService);
  private readonly pedidoService = inject(PedidoService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  private readonly sessao = inject(SessaoClienteService);
  private readonly estoque = inject(EstoqueCarrinhoService);

  protected readonly endereco = computed<Endereco | null>(() => {
    const id = this.enderecoService.selecionadoId();
    return this.enderecoService.enderecos().find((endereco) => endereco.id === id) ?? null;
  });
  protected readonly itens = this.carrinho.itens;
  protected readonly totalProdutos = computed(() => this.carrinho.totalExibicaoCentavos());
  protected readonly confirmacao = signal(false);
  protected readonly finalizando = signal(false);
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
    if (this.finalizando() || this.cupom.consultando()) return;
    if (!loja || !endereco || itens.length === 0 || !this.confirmacao()) {
      this.notificacoes.aviso('Confirme os produtos e o endereço antes de finalizar o pedido.');
      return;
    }

    if (this.carrinho.temIndisponivel()) {
      this.notificacoes.aviso('Remova do carrinho os itens esgotados antes de finalizar o pedido.');
      return;
    }

    this.finalizando.set(true);
    try {
      const pedido =
        this.pedidoPendente() ?? (await this.registrar(loja.slug, itens, endereco.id));
      if (pedido) await this.abrirConfirmacao(loja.slug, pedido);
    } finally {
      this.finalizando.set(false);
    }
  }

  private async registrar(
    slug: string,
    itens: ItemCarrinho[],
    enderecoId: string,
  ): Promise<Pedido | null> {
    try {
      const cupom = this.cupom.aplicado();
      const pedido = await firstValueFrom(
        this.pedidoService.criar(slug, {
          itens,
          enderecoId,
          ...(cupom && {
            cupom: { codigo: cupom.codigo, descontoCentavos: this.cupom.descontoCentavos() },
          }),
        }),
      );
      this.pedidoPendente.set(pedido);
      this.notificacoes.sucesso('Pedido registrado com sucesso.');
      return pedido;
    } catch (erro) {
      this.sessao.tratarErro(
        slug,
        erro,
        'Não foi possível registrar o pedido. Tente novamente.',
        'Pedido',
        'checkout/revisao',
      );
      if (erro instanceof HttpErrorResponse && erro.status === 409) {
        // O cliente precisa ver os novos preços, quantidades e desconto antes de confirmar de novo.
        this.confirmacao.set(false);
        this.estoque.conferir();
        this.cupom.conferir();
      }
      return null;
    }
  }

  private async abrirConfirmacao(slug: string, pedido: Pedido): Promise<void> {
    try {
      const navegou = await this.router.navigate([
        '/',
        slug,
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
      this.cupom.remover();
      this.pedidoPendente.set(null);
    } catch (erro) {
      console.error('Não foi possível abrir a confirmação do pedido.', erro);
      this.notificacoes.erro(
        'O pedido foi registrado, mas não foi possível abrir a confirmação. Tente novamente.',
      );
    }
  }
}
