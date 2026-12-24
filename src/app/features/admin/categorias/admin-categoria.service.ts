import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { Categoria } from '../../../models/categoria.model';
import { categoriaDaApi, categoriasDaApi } from '../../catalogo/categoria-api';

@Injectable({ providedIn: 'root' })
export class AdminCategoriaService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /** Usa a lista pública, sem o cache da vitrine, para o painel sempre ver o estado atual. */
  listar(slug: string): Observable<Categoria[]> {
    return this.http.get<unknown>(`${this.urlLoja(slug)}/categories`).pipe(map(categoriasDaApi));
  }

  criar(slug: string, nome: string): Observable<Categoria> {
    return this.http.post<unknown>(this.urlAdmin(slug), { nome }).pipe(map(categoriaDaApi));
  }

  renomear(slug: string, id: string, nome: string): Observable<Categoria> {
    return this.http
      .put<unknown>(`${this.urlAdmin(slug)}/${encodeURIComponent(id)}`, { nome })
      .pipe(map(categoriaDaApi));
  }

  excluir(slug: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.urlAdmin(slug)}/${encodeURIComponent(id)}`);
  }

  /** Define as categorias do menu, na ordem informada, e retorna a lista atualizada. */
  definirMenu(slug: string, categoriaIds: string[]): Observable<Categoria[]> {
    return this.http
      .put<unknown>(`${this.urlAdmin(slug)}/menu`, { categoriaIds })
      .pipe(map(categoriasDaApi));
  }

  private urlLoja(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}`;
  }

  private urlAdmin(slug: string): string {
    return `${this.urlLoja(slug)}/admin/categories`;
  }
}
