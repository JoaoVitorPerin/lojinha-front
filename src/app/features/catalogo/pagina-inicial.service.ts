import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, timeout } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { PaginaInicial } from '../../models/pagina-inicial.model';
import { paginaInicialDaApi } from './pagina-inicial-api';

/** Mantém os produtos à venda quando a personalização da loja não puder ser carregada. */
const PAGINA_RESERVA: PaginaInicial = {
  beneficios: [],
  banners: [],
  carrosseis: [{ titulo: 'Novos produtos', tipo: 'novidades', produtoIds: [] }],
};

@Injectable({ providedIn: 'root' })
export class PaginaInicialService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  carregar(lojaSlug: string): Observable<PaginaInicial> {
    const url = `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/home`;
    return this.http.get<unknown>(url).pipe(
      timeout(5000),
      map(paginaInicialDaApi),
      catchError((erro: unknown) => {
        console.error('Não foi possível carregar a página inicial da loja.', erro);
        return of(PAGINA_RESERVA);
      }),
    );
  }
}
