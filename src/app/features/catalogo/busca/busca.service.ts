import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { Produto } from '../../../models/produto.model';
import { produtosDaApi } from '../produto-api';

/** A API não procura termos menores que este. */
export const TAMANHO_MINIMO_BUSCA = 2;
export const TAMANHO_MAXIMO_BUSCA = 100;

export interface ResultadoBusca {
  /** Sem descrição nem galeria: só o necessário para listas. */
  produtos: Produto[];
  /** Quantidade encontrada em todas as páginas. */
  total: number;
}

@Injectable({ providedIn: 'root' })
export class BuscaService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  buscar(
    lojaSlug: string,
    termo: string,
    { pagina = 1, tamanho }: { pagina?: number; tamanho: number },
  ): Observable<ResultadoBusca> {
    const url = `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/products/search`;
    return this.http.get<unknown>(url, { params: { q: termo, pagina, tamanho } }).pipe(
      timeout(5000),
      map((valor) => {
        const { itens, total } = (valor ?? {}) as Record<string, unknown>;
        if (typeof total !== 'number') {
          throw new Error('A API retornou a busca em um formato inválido.');
        }
        return { produtos: produtosDaApi(itens), total };
      }),
    );
  }
}
