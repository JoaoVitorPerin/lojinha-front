import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NEVER, finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import {
  NOME_STATUS_PEDIDO,
  Pedido,
  STATUS_PEDIDO,
  StatusPedido,
  ehStatusPedido,
} from '../../../models/pedido.model';
import { ListaPedidos } from '../../../shared/lista-pedidos';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminPedidoService } from './admin-pedido.service';
import { AvisoPedidosService } from './aviso-pedidos.service';

interface AcaoPedido {
  nome: string;
  status: StatusPedido;
}

const CANCELAR: AcaoPedido = { nome: 'Cancelar', status: 'cancelado' };

/** Próximos passos de cada situação; a API valida as mesmas regras. */
const ACOES: Record<StatusPedido, AcaoPedido[]> = {
  'aguardando-whatsapp': [{ nome: 'Confirmar', status: 'confirmado' }, CANCELAR],
  confirmado: [{ nome: 'Marcar como entregue', status: 'entregue' }, CANCELAR],
  entregue: [{ nome: 'Desfazer entrega', status: 'confirmado' }],
  cancelado: [],
};

@Component({
  selector: 'app-admin-pedidos',
  templateUrl: './admin-pedidos.component.html',
  styleUrls: ['../admin.component.scss', './admin-pedidos.component.scss'],
  imports: [CurrencyPipe, DatePipe],
})
export class AdminPedidosComponent {
  private readonly tenant = inject(TenantService);
  private readonly pedidoService = inject(AdminPedidoService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly aviso = inject(AvisoPedidosService);
  protected readonly situacoes = STATUS_PEDIDO;
  protected readonly nomeStatus = NOME_STATUS_PEDIDO;
  protected readonly acoes = ACOES;
  protected readonly salvandoId = signal<string | null>(null);
  protected readonly lista = new ListaPedidos(
    (filtro) => {
      const slug = this.tenant.slug();
      if (!filtro.antes) this.aviso.marcarVistos();
      return slug ? this.pedidoService.listar(slug, filtro) : NEVER;
    },
    (erro) =>
      this.sessao.tratarErro(
        this.tenant.slug() ?? '',
        erro,
        'Não foi possível carregar os pedidos.',
        'Pedidos',
      ),
  );

  constructor() {
    afterNextRender(() => this.lista.recarregar());
  }

  protected filtrarStatus(valor: string): void {
    this.lista.filtrar({ status: ehStatusPedido(valor) ? valor : undefined });
  }

  protected mudarStatus(pedido: Pedido, { status }: AcaoPedido): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvandoId()) return;
    if (
      status === 'cancelado' &&
      !window.confirm(
        `Cancelar o pedido #${pedido.numero}? As peças voltam para o estoque e isso não pode ser desfeito.`,
      )
    ) {
      return;
    }

    this.salvandoId.set(pedido.id);
    this.pedidoService
      .mudarStatus(slug, pedido.id, status)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvandoId.set(null)),
      )
      .subscribe({
        next: (salvo) => {
          this.lista.substituir(salvo);
          this.aviso.atualizar();
          this.notificacoes.sucesso(
            `Pedido #${salvo.numero}: ${NOME_STATUS_PEDIDO[salvo.status].toLowerCase()}.`,
            'Pedidos',
          );
        },
        error: (erro: unknown) => {
          this.sessao.tratarErro(slug, erro, 'Não foi possível atualizar o pedido.', 'Pedidos');
          if (erro instanceof HttpErrorResponse && erro.status === 409) this.lista.recarregar();
        },
      });
  }

  protected linkWhatsApp({ numero, cliente }: Pedido): string | null {
    const digitos = cliente?.telefone.replace(/\D/g, '') ?? '';
    if (digitos.length < 10) return null;
    // Com até 11 dígitos, o telefone tem só o DDD e falta o código do Brasil.
    const telefone = digitos.length <= 11 ? `55${digitos}` : digitos;
    const texto = `Olá! Aqui é da ${this.tenant.loja()?.nome ?? 'loja'}. Falo sobre o seu pedido #${numero}.`;
    return `https://wa.me/${telefone}?text=${encodeURIComponent(texto)}`;
  }
}
