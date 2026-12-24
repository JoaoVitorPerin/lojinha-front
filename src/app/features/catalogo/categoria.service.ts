import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, shareReplay, throwError, timeout } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { Categoria } from '../../models/categoria.model';
import { categoriasDaApi } from './categoria-api';

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly cache = new Map<string, Observable<Categoria[]>>();

  /** Categorias da loja. O resultado é reaproveitado porque o header é recriado a cada página. */
  listar(lojaSlug: string): Observable<Categoria[]> {
    const emCache = this.cache.get(lojaSlug);
    if (emCache) return emCache;

    const url = `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/categories`;
    const categorias = this.http.get<unknown>(url).pipe(
      timeout(5000),
      map(categoriasDaApi),
      catchError((erro: unknown) => {
        this.cache.delete(lojaSlug);
        console.error('Não foi possível carregar as categorias da loja.', erro);
        return throwError(() => erro);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.cache.set(lojaSlug, categorias);
    return categorias;
  }
}
