import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { SessaoClienteService } from '../../../core/auth/sessao-cliente.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import {
  DESCRICAO_STATUS_PEDIDO,
  NOME_STATUS_PEDIDO,
  Pedido,
} from '../../../models/pedido.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { PedidoService } from '../pedido.service';

@Component({
  selector: 'app-confirmacao-checkout',
  templateUrl: './confirmacao.component.html',
  styleUrls: ['./confirmacao.component.scss'],
  imports: [CurrencyPipe, DatePipe, HeaderComponent, RouterLink],
})
export class ConfirmacaoComponent {
  protected readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly pedidoService = inject(PedidoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly sessao = inject(SessaoClienteService);
  private readonly platformId = inject(PLATFORM_ID);
  protected readonly nomeStatus = NOME_STATUS_PEDIDO;
  protected readonly descricaoStatus = DESCRICAO_STATUS_PEDIDO;
  private readonly pedidoId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('pedidoId'))),
    { initialValue: null },
  );

  protected readonly pedido = signal<Pedido | null>(null);
  protected readonly estado = signal<'carregando' | 'pronto' | 'erro' | 'nao-encontrado'>(
    'carregando',
  );
  protected readonly urlWhatsApp = computed(() => {
    const pedido = this.pedido();
    const loja = this.tenant.loja();
    if (!pedido || !loja || pedido.status === 'cancelado' || pedido.status === 'entregue') {
      return null;
    }

    const telefone = loja.whatsapp.replace(/\D/g, '');
    if (!telefone) return null;

    return `https://wa.me/${telefone}?text=${encodeURIComponent(
      this.mensagemWhatsApp(pedido, loja.nome),
    )}`;
  });

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      const id = this.pedidoId();
      // A sessão do cliente só existe no navegador.
      if (slug && id && isPlatformBrowser(this.platformId)) untracked(() => this.carregar());
    });
    effect(() => {
      const loja = this.tenant.loja();
      if (this.pedido() && loja && !loja.whatsapp.replace(/\D/g, '')) {
        this.notificacoes.erro(
          'Não foi possível abrir o WhatsApp desta loja. Entre em contato diretamente com o vendedor para concluir seu pedido.',
          'WhatsApp indisponível',
        );
      }
    });
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    const id = this.pedidoId();
    if (!slug || !id) return;

    this.estado.set('carregando');
    this.pedidoService.buscar(slug, id).subscribe({
      next: (pedido) => {
        this.pedido.set(pedido);
        this.estado.set('pronto');
      },
      error: (erro: unknown) => {
        this.pedido.set(null);
        if (erro instanceof HttpErrorResponse && erro.status === 404) {
          this.estado.set('nao-encontrado');
          return;
        }
        this.estado.set('erro');
        this.sessao.tratarErro(
          slug,
          erro,
          'Não foi possível carregar o pedido.',
          'Pedido',
          `checkout/confirmacao/${id}`,
        );
      },
    });
  }

  private mensagemWhatsApp(pedido: Pedido, nomeLoja: string): string {
    const itens = pedido.itens
      .map((item) => `- ${item.quantidade}x ${item.nome}${item.tamanho ? ` (tamanho ${item.tamanho})` : ''}`)
      .join('\n');
    const endereco = pedido.endereco;
    const complemento = endereco.complemento ? `, ${endereco.complemento}` : '';
    const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const valor = (centavos: number) => formato.format(centavos / 100);
    const { cupom, descontoCentavos } = pedido;

    return [
      `Olá! Acabei de registrar o pedido #${pedido.numero} na ${nomeLoja}.`,
      'Gostaria de combinar a entrega e a forma de pagamento.',
      'Itens do pedido:',
      itens,
      `Endereço: ${endereco.logradouro}, ${endereco.numero}${complemento}, ${endereco.bairro}, ${endereco.cidade}/${endereco.uf}, CEP ${endereco.cep}.`,
      `Subtotal dos produtos: ${valor(pedido.totalProdutosCentavos)}.`,
      ...(cupom
        ? [
            `Cupom ${cupom.codigo}${cupom.descricao ? ` (${cupom.descricao})` : ''}${descontoCentavos ? `: -${valor(descontoCentavos)}` : ''}.`,
            `Total com o cupom: ${valor(pedido.totalCentavos)}.`,
          ]
        : []),
    ].join('\n');
  }
}
