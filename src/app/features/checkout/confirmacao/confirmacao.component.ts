import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Pedido } from '../../../models/pedido.model';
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
  private readonly pedidoId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('pedidoId'))),
    { initialValue: null },
  );

  protected readonly pedido = computed(() => {
    const slug = this.tenant.slug();
    const id = this.pedidoId();
    return slug && id ? this.pedidoService.buscar(slug, id) : null;
  });
  protected readonly urlWhatsApp = computed(() => {
    const pedido = this.pedido();
    const loja = this.tenant.loja();
    if (!pedido || !loja) return null;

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
      if (this.pedido() && !this.urlWhatsApp()) {
        this.notificacoes.erro(
          'Não foi possível abrir o WhatsApp desta loja. Entre em contato diretamente com o vendedor para concluir seu pedido.',
          'WhatsApp indisponível',
        );
      }
    });
  }

  private mensagemWhatsApp(pedido: Pedido, nomeLoja: string): string {
    const itens = pedido.itens
      .map((item) => `- ${item.quantidade}x ${item.nome}${item.tamanho ? ` (tamanho ${item.tamanho})` : ''}`)
      .join('\n');
    const endereco = pedido.endereco;
    const complemento = endereco.complemento ? `, ${endereco.complemento}` : '';
    const valor = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(pedido.totalProdutosCentavos / 100);

    return [
      `Olá! Acabei de registrar o pedido ${pedido.id} na ${nomeLoja}.`,
      'Gostaria de combinar a entrega e a forma de pagamento.',
      'Itens do pedido:',
      itens,
      `Endereço: ${endereco.logradouro}, ${endereco.numero}${complemento}, ${endereco.bairro}, ${endereco.cidade}/${endereco.uf}, CEP ${endereco.cep}.`,
      `Subtotal dos produtos: ${valor}.`,
    ].join('\n');
  }
}
