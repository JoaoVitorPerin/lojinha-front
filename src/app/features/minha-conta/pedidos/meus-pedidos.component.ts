import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Pedido } from '../../../models/pedido.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { PedidoService } from '../../checkout/pedido.service';

type PeriodoPedidos = 'todos' | '30-dias' | '90-dias' | 'ano';
type FiltroStatusPedidos = 'todos' | 'aguardando-whatsapp';

@Component({
  selector: 'app-meus-pedidos',
  templateUrl: './meus-pedidos.component.html',
  styleUrls: ['./meus-pedidos.component.scss'],
  imports: [CurrencyPipe, DatePipe, HeaderComponent, RouterLink],
})
export class MeusPedidosComponent {
  protected readonly tenant = inject(TenantService);
  private readonly pedidoService = inject(PedidoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly pedidos = signal<Pedido[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly busca = signal('');
  protected readonly periodo = signal<PeriodoPedidos>('todos');
  protected readonly status = signal<FiltroStatusPedidos>('todos');

  protected readonly pedidosFiltrados = computed(() => {
    const busca = this.busca().trim().toLocaleLowerCase('pt-BR');
    const inicioPeriodo = this.inicioPeriodo(this.periodo(), new Date());

    return this.pedidos().filter((pedido) => {
      if (busca) {
        const correspondeBusca =
          pedido.id.toLocaleLowerCase('pt-BR').includes(busca) ||
          pedido.itens.some((item) => item.nome.toLocaleLowerCase('pt-BR').includes(busca));
        if (!correspondeBusca) return false;
      }

      if (inicioPeriodo && new Date(pedido.criadoEm) < inicioPeriodo) return false;
      const statusPedido = pedido.status ?? 'aguardando-whatsapp';
      if (this.status() !== 'todos' && this.status() !== statusPedido) return false;
      return true;
    });
  });

  constructor() {
    effect(() => {
      if (isPlatformBrowser(this.platformId)) {
        this.carregarPedidos(this.tenant.slug());
      }
    });
  }

  atualizarBusca(evento: Event): void {
    this.busca.set((evento.target as HTMLInputElement).value);
  }

  atualizarPeriodo(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    if (
      valor === 'todos' ||
      valor === '30-dias' ||
      valor === '90-dias' ||
      valor === 'ano'
    ) {
      this.periodo.set(valor);
    }
  }

  atualizarStatus(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    if (valor === 'todos' || valor === 'aguardando-whatsapp') {
      this.status.set(valor);
    }
  }

  carregarNovamente(): void {
    this.carregarPedidos(this.tenant.slug());
  }

  private carregarPedidos(slug: string | null): void {
    this.carregando.set(true);
    this.erroCarregamento.set(false);
    if (!slug) {
      this.pedidos.set([]);
      this.carregando.set(false);
      return;
    }

    try {
      this.pedidos.set(this.pedidoService.listar(slug));
    } catch (erro) {
      this.pedidos.set([]);
      this.erroCarregamento.set(true);
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível carregar seus pedidos.',
        'Meus pedidos',
      );
    } finally {
      this.carregando.set(false);
    }
  }

  private inicioPeriodo(periodo: PeriodoPedidos, agora: Date): Date | null {
    if (periodo === 'ano') return new Date(agora.getFullYear(), 0, 1);
    if (periodo === 'todos') return null;

    const dias = periodo === '30-dias' ? 30 : 90;
    const inicio = new Date(agora);
    inicio.setDate(inicio.getDate() - dias);
    return inicio;
  }
}
