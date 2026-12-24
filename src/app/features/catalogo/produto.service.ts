import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable, catchError, map, of, timeout } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { Produto } from '../../models/produto.model';
import { NotificacaoService } from '../../shared/notificacao.service';
import { produtosDaApi } from './produto-api';

@Injectable({ providedIn: 'root' })
export class ProdutoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly platformId = inject(PLATFORM_ID);

  /** Produtos ativos da loja. Se a API falhar, avisa o cliente e retorna uma lista vazia. */
  listar(lojaSlug: string): Observable<Produto[]> {
    const url = `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/products`;
    return this.http.get<unknown>(url).pipe(
      timeout(5000),
      map(produtosDaApi),
      catchError((erro: unknown) => {
        console.error('Não foi possível carregar os produtos da loja.', erro);
        if (isPlatformBrowser(this.platformId)) {
          this.notificacoes.erro(
            'Não foi possível carregar os produtos. Tente novamente em instantes.',
            'Produtos',
          );
        }
        return of([]);
      }),
    );
  }
}
