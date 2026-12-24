import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { MasterAuthService } from '../../core/auth/master-auth.service';

export interface LojaMaster {
  id: string;
  slug: string;
  nome: string;
  whatsapp: string;
  criadaEm: string;
  /** Ausente quando a loja está ativa. */
  suspensaEm?: string;
  produtosAtivos: number;
}

function lojaMasterDaApi(valor: unknown): LojaMaster {
  const loja = (valor ?? {}) as Record<string, unknown>;
  const { id, slug, nome, whatsapp, criadaEm, suspensaEm, produtosAtivos } = loja;
  if (
    typeof id !== 'string' ||
    typeof slug !== 'string' ||
    typeof nome !== 'string' ||
    typeof whatsapp !== 'string' ||
    typeof criadaEm !== 'string' ||
    (suspensaEm !== null && typeof suspensaEm !== 'string') ||
    typeof produtosAtivos !== 'number'
  ) {
    throw new Error('A API retornou uma loja em um formato inválido.');
  }
  return { id, slug, nome, whatsapp, criadaEm, suspensaEm: suspensaEm ?? undefined, produtosAtivos };
}

@Injectable({ providedIn: 'root' })
export class MasterLojasService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(MasterAuthService);
  private readonly url = `${inject(API_BASE_URL)}/master/tenants`;

  listar(): Observable<LojaMaster[]> {
    return this.http.get<unknown>(this.url, { headers: this.auth.cabecalhos() }).pipe(
      timeout(10_000),
      map((lojas) => {
        if (!Array.isArray(lojas)) {
          throw new Error('A API retornou a lista de lojas em um formato inválido.');
        }
        return lojas.map(lojaMasterDaApi);
      }),
    );
  }

  definirAtiva(id: string, ativo: boolean): Observable<LojaMaster> {
    return this.http
      .put<unknown>(
        `${this.url}/${encodeURIComponent(id)}/status`,
        { ativo },
        { headers: this.auth.cabecalhos() },
      )
      .pipe(map(lojaMasterDaApi));
  }
}
