import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { Produto } from '../../../models/produto.model';
import { produtoDaApi, produtosDaApi } from '../../catalogo/produto-api';

export interface DadosProduto {
  nome: string;
  categoriaId: string | null;
  descricao: string | null;
  precoCentavos: number;
  precoDescontoCentavos: number | null;
  imagemUrl: string | null;
  ativo: boolean;
}

@Injectable({ providedIn: 'root' })
export class AdminProdutoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  listar(slug: string): Observable<Produto[]> {
    return this.http.get<unknown>(this.url(slug)).pipe(map(produtosDaApi));
  }

  criar(slug: string, dados: DadosProduto): Observable<Produto> {
    return this.http.post<unknown>(this.url(slug), dados).pipe(map(produtoDaApi));
  }

  atualizar(slug: string, id: string, dados: DadosProduto): Observable<Produto> {
    return this.http
      .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}`, dados)
      .pipe(map(produtoDaApi));
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/products`;
  }
}
