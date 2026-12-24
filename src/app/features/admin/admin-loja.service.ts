import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { lojaDaApi } from '../../core/tenant/loja-api';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja, TemaLoja } from '../../models/loja.model';

export interface DadosLoja {
  nome: string;
  whatsapp: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  tema: TemaLoja;
}

@Injectable({ providedIn: 'root' })
export class AdminLojaService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly tenant = inject(TenantService);

  carregar(slug: string): Observable<Loja> {
    return this.http.get<unknown>(this.url(slug)).pipe(map(lojaDaApi));
  }

  salvar(slug: string, dados: DadosLoja): Observable<Loja> {
    return this.http.put<unknown>(this.url(slug), dados).pipe(
      map(lojaDaApi),
      tap((loja) => this.tenant.atualizar(loja)),
    );
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/store`;
  }
}
