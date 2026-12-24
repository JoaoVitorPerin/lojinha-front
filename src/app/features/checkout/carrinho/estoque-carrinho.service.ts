import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { estoqueDaApi, tamanhosDaApi } from '../../catalogo/produto-api';
import { CarrinhoService, ProdutoNaLoja } from './carrinho.service';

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
   * Atualiza no carrinho o preço e a quantidade disponível, que podem ter mudado desde que o
   * cliente escolheu os produtos. Sem resposta da API, vale o que já se sabia.
   */
  conferir(): void {
    const slug = this.tenant.slug();
    const ids = [...new Set(this.carrinho.itens().map(({ produtoId }) => produtoId))].slice(
      0,
      MAXIMO_POR_CONSULTA,
    );
    if (!slug || !ids.length) return;

    this.http
      .get<unknown>(`${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/products/cart`, {
        params: { ids },
      })
      .pipe(timeout(5000), map(produtosDaResposta))
      .subscribe({
        next: (naLoja) => {
          if (this.tenant.slug() !== slug) return;
          if (this.carrinho.atualizarProdutos(new Set(ids), naLoja)) {
            this.notificacoes.aviso(
              'Atualizamos preços ou quantidades que mudaram na loja. Confira os itens.',
              'Carrinho',
            );
          }
        },
        error: (erro: unknown) =>
          console.error('Não foi possível conferir os itens do carrinho.', erro),
      });
  }
}

function produtosDaResposta(valor: unknown): Map<string, ProdutoNaLoja> {
  const invalido = () => new Error('A API retornou os itens do carrinho em um formato inválido.');
  if (!Array.isArray(valor)) throw invalido();
  return new Map(
    valor.map((item: unknown) => {
      const { produtoId, precoCentavos, isVestuario, tamanhos, estoque } = (item ?? {}) as Record<
        string,
        unknown
      >;
      if (typeof produtoId !== 'string' || !Number.isInteger(precoCentavos)) throw invalido();
      return [
        produtoId,
        {
          precoCentavos: precoCentavos as number,
          isVestuario: isVestuario === true,
          tamanhos: tamanhosDaApi(tamanhos),
          ...estoqueDaApi(estoque),
        },
      ];
    }),
  );
}
