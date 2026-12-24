import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { PaginaPedidos, Pedido } from '../../models/pedido.model';
import {
  FiltroPedidos,
  paginaPedidosDaApi,
  parametrosPedidos,
  pedidoDaApi,
} from '../../shared/pedido-api';

interface NovoPedido {
  itens: ItemCarrinho[];
  enderecoId: string;
  cupom?: { codigo: string; descontoCentavos: number };
}

/** Pedidos do cliente. Só chame no navegador: a sessão não existe no servidor. */
@Injectable({ providedIn: 'root' })
export class PedidoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /** Envia o que foi escolhido; preços, estoque e total definitivos são calculados pela API. */
  criar(lojaSlug: string, { itens, enderecoId, cupom }: NovoPedido): Observable<Pedido> {
    const pedido = {
      enderecoId,
      ...(cupom && { cupom: cupom.codigo }),
      totalCentavos:
        itens.reduce((soma, i) => soma + i.precoCentavos * i.quantidade, 0) -
        (cupom?.descontoCentavos ?? 0),
      itens: itens.map(({ produtoId, tamanho, quantidade }) => ({
        produtoId,
        ...(tamanho && { tamanho }),
        quantidade,
      })),
    };
    const chave = this.chaveDaTentativa(lojaSlug, JSON.stringify(pedido));
    return this.http.post<unknown>(this.url(lojaSlug), { ...pedido, chave }).pipe(
      map(pedidoDaApi),
      tap(() => sessionStorage.removeItem(this.localDaChave(lojaSlug))),
    );
  }

  listar(lojaSlug: string, filtro: FiltroPedidos = {}): Observable<PaginaPedidos> {
    return this.http
      .get<unknown>(this.url(lojaSlug), { params: parametrosPedidos(filtro) })
      .pipe(map(paginaPedidosDaApi));
  }

  buscar(lojaSlug: string, id: string): Observable<Pedido> {
    return this.http
      .get<unknown>(`${this.url(lojaSlug)}/${encodeURIComponent(id)}`)
      .pipe(map(pedidoDaApi));
  }

  /**
   * Repetir a mesma compra depois de uma falha usa a mesma chave, mesmo após recarregar a página:
   * se o pedido já tinha sido criado, a API o devolve em vez de criar outro.
   */
  private chaveDaTentativa(lojaSlug: string, conteudo: string): string {
    const local = this.localDaChave(lojaSlug);
    try {
      const salva: unknown = JSON.parse(sessionStorage.getItem(local) ?? 'null');
      const { conteudo: anterior, chave } = (salva ?? {}) as Record<string, unknown>;
      if (anterior === conteudo && typeof chave === 'string') return chave;
    } catch {
      // Valor adulterado: uma chave nova o substitui.
    }
    const chave = crypto.randomUUID();
    sessionStorage.setItem(local, JSON.stringify({ conteudo, chave }));
    return chave;
  }

  private localDaChave(lojaSlug: string): string {
    return `pedido-tentativa:${lojaSlug}`;
  }

  private url(lojaSlug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/me/orders`;
  }
}
