import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { PaginaPedidos, Pedido, StatusPedido } from '../../../models/pedido.model';
import {
  FiltroPedidos,
  paginaPedidosDaApi,
  parametrosPedidos,
  pedidoDaApi,
} from '../../../shared/pedido-api';

@Injectable({ providedIn: 'root' })
export class AdminPedidoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  listar(slug: string, filtro: FiltroPedidos): Observable<PaginaPedidos> {
    return this.http
      .get<unknown>(this.url(slug), { params: parametrosPedidos(filtro) })
      .pipe(map(paginaPedidosDaApi));
  }

  mudarStatus(slug: string, id: string, status: StatusPedido): Observable<Pedido> {
    return this.http
      .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}/status`, { status })
      .pipe(map(pedidoDaApi));
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/orders`;
  }
}
