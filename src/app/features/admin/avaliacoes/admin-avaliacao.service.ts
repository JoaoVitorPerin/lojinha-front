import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { AvaliacaoProduto } from '../../../models/avaliacao.model';
import { avaliacaoDaApi, avaliacaoInvalida } from '../../../shared/avaliacao-api';

export interface AvaliacaoAdmin extends AvaliacaoProduto {
  produtoId: string;
  produtoNome: string;
  oculta: boolean;
}

export interface PaginaAvaliacoesAdmin {
  itens: AvaliacaoAdmin[];
  temMais: boolean;
}

function paginaDaApi(valor: unknown): PaginaAvaliacoesAdmin {
  const { itens, temMais } = (valor ?? {}) as Record<string, unknown>;
  if (!Array.isArray(itens) || typeof temMais !== 'boolean') return avaliacaoInvalida();
  return {
    itens: itens.map((item: unknown) => {
      const { produtoId, produtoNome, oculta, avaliacao } = (item ?? {}) as Record<string, unknown>;
      if (
        typeof produtoId !== 'string' ||
        typeof produtoNome !== 'string' ||
        typeof oculta !== 'boolean'
      ) {
        return avaliacaoInvalida();
      }
      return { ...avaliacaoDaApi(avaliacao), produtoId, produtoNome, oculta };
    }),
    temMais,
  };
}

@Injectable({ providedIn: 'root' })
export class AdminAvaliacaoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /** Da mais nova à mais antiga; `antes` é o id da última já exibida. */
  listar(slug: string, antes?: string): Observable<PaginaAvaliacoesAdmin> {
    return this.http
      .get<unknown>(this.url(slug), { params: { tamanho: 20, ...(antes && { antes }) } })
      .pipe(map(paginaDaApi));
  }

  mudarVisibilidade(slug: string, id: string, oculta: boolean): Observable<void> {
    return this.http.put<void>(`${this.url(slug)}/${encodeURIComponent(id)}/visibility`, { oculta });
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/reviews`;
  }
}
