import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../core/auth/auth.service';
import { MasterAuthService } from '../../core/auth/master-auth.service';
import { lojaDaApi } from '../../core/tenant/loja-api';
import { Loja } from '../../models/loja.model';
import { ImagemProduto } from '../../models/produto.model';
import { DadosLoja } from '../admin/formulario-loja/formulario-loja';
import { imagemDaApi } from '../catalogo/produto-api';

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

export interface Administrador {
  nome: string;
  email: string;
}

export interface NovaLoja extends DadosLoja {
  slug: string;
  donoNome: string;
  donoEmail: string;
}

/** A senha é gerada pela API e só aparece nesta resposta. */
export interface AcessoPainel {
  email: string;
  senha: string;
  contaNova: boolean;
}

function acessoDaApi(valor: unknown): AcessoPainel {
  const { email, senha, contaNova } = (valor ?? {}) as Record<string, unknown>;
  if (typeof email !== 'string' || typeof senha !== 'string' || typeof contaNova !== 'boolean') {
    throw new Error('A API retornou os dados de acesso em um formato inválido.');
  }
  return { email, senha, contaNova };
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

  criar(dados: NovaLoja): Observable<{ id: string; slug: string; acesso: AcessoPainel }> {
    return this.http.post<unknown>(this.url, dados, { headers: this.auth.cabecalhos() }).pipe(
      map((resposta) => {
        const { id, slug, acesso } = (resposta ?? {}) as Record<string, unknown>;
        if (typeof id !== 'string' || typeof slug !== 'string') {
          throw new Error('A API retornou a loja em um formato inválido.');
        }
        return { id, slug, acesso: acessoDaApi(acesso) };
      }),
    );
  }

  obter(id: string): Observable<{ loja: Loja; administradores: Administrador[] }> {
    return this.http.get<unknown>(this.urlLoja(id), { headers: this.auth.cabecalhos() }).pipe(
      timeout(10_000),
      map((resposta) => {
        const { loja, administradores } = (resposta ?? {}) as Record<string, unknown>;
        if (!Array.isArray(administradores)) {
          throw new Error('A API retornou a loja em um formato inválido.');
        }
        return {
          loja: lojaDaApi(loja),
          administradores: administradores.map((valor) => {
            const { nome, email } = (valor ?? {}) as Record<string, unknown>;
            return { nome: String(nome ?? ''), email: String(email ?? '') };
          }),
        };
      }),
    );
  }

  salvar(id: string, dados: DadosLoja): Observable<Loja> {
    return this.http
      .put<unknown>(this.urlLoja(id), dados, { headers: this.auth.cabecalhos() })
      .pipe(map(lojaDaApi));
  }

  /** Envia um logo ou favicon; a API o apaga se ele não for usado ao salvar a loja. */
  enviarImagem(id: string, arquivo: File): Observable<ImagemProduto> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return this.http
      .post<unknown>(`${this.urlLoja(id)}/images`, corpo, { headers: this.auth.cabecalhos() })
      .pipe(map(imagemDaApi));
  }

  /** Dá acesso ao painel ou, se o e-mail já tiver conta na loja, gera uma senha nova. */
  darAcesso(id: string, dados: Administrador): Observable<AcessoPainel> {
    return this.http
      .post<unknown>(`${this.urlLoja(id)}/admins`, dados, { headers: this.auth.cabecalhos() })
      .pipe(map(acessoDaApi));
  }

  definirAtiva(id: string, ativo: boolean): Observable<LojaMaster> {
    return this.http
      .put<unknown>(
        `${this.urlLoja(id)}/status`,
        { ativo },
        { headers: this.auth.cabecalhos() },
      )
      .pipe(map(lojaMasterDaApi));
  }

  private urlLoja(id: string): string {
    return `${this.url}/${encodeURIComponent(id)}`;
  }
}
