import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { Cupom, cupomDaApi } from '../../../models/cupom.model';

export interface CupomAdmin extends Cupom {
  id: string;
  limiteUsos?: number;
  usos: number;
  /** Último dia em que vale, como `2027-01-31`. */
  validoAte?: string;
  ativo: boolean;
}

export interface DadosCupom {
  codigo: string;
  percentual: number | null;
  valorCentavos: number | null;
  descricao: string | null;
  minimoCentavos: number | null;
  limiteUsos: number | null;
  validoAte: string | null;
  ativo: boolean;
}

function cupomAdminDaApi(valor: unknown): CupomAdmin {
  const { id, cupom, limiteUsos, usos, validoAte, ativo } = (valor ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || !Number.isInteger(usos) || typeof ativo !== 'boolean') {
    throw new Error('A API retornou um cupom em um formato inválido.');
  }
  return {
    ...cupomDaApi(cupom),
    id,
    usos: usos as number,
    ativo,
    ...(typeof limiteUsos === 'number' && { limiteUsos }),
    ...(typeof validoAte === 'string' && { validoAte }),
  };
}

@Injectable({ providedIn: 'root' })
export class AdminCupomService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  listar(slug: string): Observable<CupomAdmin[]> {
    return this.http.get<unknown>(this.url(slug)).pipe(
      map((valor) => {
        if (!Array.isArray(valor)) {
          throw new Error('A API retornou a lista de cupons em um formato inválido.');
        }
        return valor.map(cupomAdminDaApi);
      }),
    );
  }

  criar(slug: string, dados: DadosCupom): Observable<CupomAdmin> {
    return this.http.post<unknown>(this.url(slug), dados).pipe(map(cupomAdminDaApi));
  }

  atualizar(slug: string, id: string, dados: DadosCupom): Observable<CupomAdmin> {
    return this.http
      .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}`, dados)
      .pipe(map(cupomAdminDaApi));
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/coupons`;
  }
}
