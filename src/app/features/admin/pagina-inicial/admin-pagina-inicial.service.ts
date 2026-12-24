import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { Banner, PaginaInicial } from '../../../models/pagina-inicial.model';
import { paginaInicialDaApi } from '../../catalogo/pagina-inicial-api';

export interface DadosPaginaInicial extends Omit<PaginaInicial, 'banners'> {
  banners: Omit<Banner, 'imagemUrl'>[];
}

@Injectable({ providedIn: 'root' })
export class AdminPaginaInicialService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  /** Ao contrário da vitrine, repassa o erro: editar a página reserva apagaria a verdadeira. */
  carregar(slug: string): Observable<PaginaInicial> {
    return this.http.get<unknown>(`${this.url(slug)}/home`).pipe(map(paginaInicialDaApi));
  }

  salvar(slug: string, dados: DadosPaginaInicial): Observable<PaginaInicial> {
    return this.http
      .put<unknown>(`${this.url(slug)}/admin/home`, dados)
      .pipe(map(paginaInicialDaApi));
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}`;
  }
}
