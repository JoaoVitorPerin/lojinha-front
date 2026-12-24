import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../core/auth/auth.service';
import {
  AvaliacaoProduto,
  AvaliacoesDoProduto,
  AvaliacoesPendentes,
  NovaAvaliacao,
} from '../models/avaliacao.model';
import { avaliacaoDaApi, avaliacoesDoProdutoDaApi, pendentesDaApi } from './avaliacao-api';

@Injectable({ providedIn: 'root' })
export class AvaliacaoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /** Da mais nova à mais antiga; `antes` é o id da última já exibida. */
  listar(lojaSlug: string, produtoId: string, antes?: string): Observable<AvaliacoesDoProduto> {
    return this.http
      .get<unknown>(`${this.url(lojaSlug)}/products/${encodeURIComponent(produtoId)}/reviews`, {
        params: antes ? { antes } : {},
      })
      .pipe(map(avaliacoesDoProdutoDaApi));
  }

  /** Exige a sessão do cliente, que só existe no navegador. */
  pendentes(lojaSlug: string): Observable<AvaliacoesPendentes> {
    return this.http.get<unknown>(`${this.url(lojaSlug)}/me/reviews`).pipe(map(pendentesDaApi));
  }

  /** A API confere a compra e define o autor pelo cadastro do cliente. */
  criar(lojaSlug: string, avaliacao: NovaAvaliacao): Observable<AvaliacaoProduto> {
    return this.http
      .post<unknown>(`${this.url(lojaSlug)}/me/reviews`, avaliacao)
      .pipe(map(avaliacaoDaApi));
  }

  private url(lojaSlug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}`;
  }
}
