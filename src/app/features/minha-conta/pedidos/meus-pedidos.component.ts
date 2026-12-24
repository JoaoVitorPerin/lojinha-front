import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NEVER } from 'rxjs';
import { SessaoClienteService } from '../../../core/auth/sessao-cliente.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import {
  DESCRICAO_STATUS_PEDIDO,
  NOME_STATUS_PEDIDO,
  STATUS_PEDIDO,
  ehStatusPedido,
} from '../../../models/pedido.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { ListaPedidos } from '../../../shared/lista-pedidos';
import { PedidoService } from '../../checkout/pedido.service';

const DIAS_POR_PERIODO: Record<string, number> = { '30-dias': 30, '90-dias': 90 };

@Component({
  selector: 'app-meus-pedidos',
  templateUrl: './meus-pedidos.component.html',
  styleUrls: ['./meus-pedidos.component.scss'],
  imports: [CurrencyPipe, DatePipe, HeaderComponent, RouterLink],
})
export class MeusPedidosComponent {
  protected readonly tenant = inject(TenantService);
  private readonly pedidoService = inject(PedidoService);
  private readonly sessao = inject(SessaoClienteService);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly situacoes = STATUS_PEDIDO;
  protected readonly nomeStatus = NOME_STATUS_PEDIDO;
  protected readonly descricaoStatus = DESCRICAO_STATUS_PEDIDO;
  protected readonly lista = new ListaPedidos(
    (filtro) => {
      const slug = this.tenant.slug();
      return slug ? this.pedidoService.listar(slug, filtro) : NEVER;
    },
    (erro) =>
      this.sessao.tratarErro(
        this.tenant.slug() ?? '',
        erro,
        'Não foi possível carregar seus pedidos.',
        'Meus pedidos',
        'minha-conta/pedidos',
      ),
  );
  protected readonly temFiltro = computed(() => Object.values(this.lista.filtro()).some(Boolean));

  constructor() {
    effect(() => {
      if (this.tenant.slug() && isPlatformBrowser(this.platformId)) {
        untracked(() => this.lista.recarregar());
      }
    });
  }

  protected filtrarStatus(valor: string): void {
    this.lista.filtrar({ status: ehStatusPedido(valor) ? valor : undefined });
  }

  protected filtrarPeriodo(valor: string): void {
    const agora = new Date();
    const dias = DIAS_POR_PERIODO[valor];
    let inicio: Date | undefined;
    if (valor === 'ano') inicio = new Date(agora.getFullYear(), 0, 1);
    else if (dias) inicio = new Date(agora.setDate(agora.getDate() - dias));
    this.lista.filtrar({ desde: inicio?.toISOString() });
  }
}
