import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { TamanhoProduto } from '../../../models/produto.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { tamanhosDaApi } from '../../catalogo/produto-api';
import { CarrinhoService } from './carrinho.service';

/** Limite de produtos por consulta aceito pela API. */
const MAXIMO_POR_CONSULTA = 100;

@Injectable({ providedIn: 'root' })
export class EstoqueCarrinhoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly tenant = inject(TenantService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly notificacoes = inject(NotificacaoService);

  /**
   * Atualiza no carrinho a quantidade disponível dos tamanhos, que pode ter mudado desde que o
   * cliente os escolheu. Sem resposta da API, vale a última quantidade conhecida.
   */
  conferir(): void {
    const slug = this.tenant.slug();
    const ids = [...new Set(this.carrinho.itens().map(({ produtoId }) => produtoId))].slice(
      0,
      MAXIMO_POR_CONSULTA,
    );
    if (!slug || !ids.length) return;

    this.http
      .get<unknown>(`${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/products/sizes`, {
        params: { ids },
      })
      .pipe(timeout(5000), map(tamanhosPorProduto))
      .subscribe({
        next: (tamanhos) => {
          if (this.tenant.slug() !== slug) return;
          if (this.carrinho.atualizarDisponiveis(new Set(ids), tamanhos)) {
            this.notificacoes.aviso(
              'Reduzimos a quantidade de itens que têm menos unidades disponíveis.',
              'Carrinho',
            );
          }
        },
        error: (erro: unknown) =>
          console.error('Não foi possível conferir os tamanhos do carrinho.', erro),
      });
  }
}

function tamanhosPorProduto(valor: unknown): Map<string, TamanhoProduto[]> {
  if (!Array.isArray(valor)) {
    throw new Error('A API retornou os tamanhos em um formato inválido.');
  }
  return new Map(
    valor.map((item: { produtoId?: unknown; tamanhos?: unknown } | null) => [
      String(item?.produtoId),
      tamanhosDaApi(item?.tamanhos),
    ]),
  );
}
