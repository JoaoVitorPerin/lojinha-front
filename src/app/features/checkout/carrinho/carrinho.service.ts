import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import {
  Produto,
  TamanhoProduto,
  ehNomeTamanhoValido,
  ehQuantidadeTamanhoValida,
} from '../../../models/produto.model';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';

const QTD_MAXIMA = 99;

function ehItemValido(x: unknown): x is ItemCarrinho {
  const i = x as ItemCarrinho;
  return (
    !!i &&
    typeof i.produtoId === 'string' &&
    typeof i.nome === 'string' &&
    Number.isInteger(i.precoCentavos) &&
    Number.isInteger(i.quantidade) &&
    (i.imagemUrl === undefined || typeof i.imagemUrl === 'string') &&
    i.quantidade >= 1 &&
    i.quantidade <= QTD_MAXIMA &&
    (i.tamanho === undefined || ehNomeTamanhoValido(i.tamanho)) &&
    (i.disponivel === undefined || ehQuantidadeTamanhoValida(i.disponivel))
  );
}

/** Preço e tamanhos atuais de um produto do carrinho. */
export interface ProdutoNaLoja {
  precoCentavos: number;
  isVestuario: boolean;
  tamanhos: TamanhoProduto[];
  /** Ausente quando a loja não controla o estoque. */
  estoque?: number;
}

/** Maior quantidade que o cliente pode pedir do item. */
export function quantidadeMaxima({ disponivel = QTD_MAXIMA }: ItemCarrinho): number {
  return Math.min(QTD_MAXIMA, disponivel);
}

function ehItem(item: ItemCarrinho, produtoId: string, tamanho?: string): boolean {
  return item.produtoId === produtoId && item.tamanho === tamanho;
}

@Injectable({ providedIn: 'root' })
export class CarrinhoService {
  private readonly tenant = inject(TenantService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly _itens = signal<ItemCarrinho[]>([]);

  readonly itens = this._itens.asReadonly();
  readonly quantidadeTotal = computed(() =>
    this._itens().reduce((soma, i) => soma + i.quantidade, 0),
  );

  readonly totalExibicaoCentavos = computed(() =>
    this._itens().reduce((soma, i) => soma + i.precoCentavos * i.quantidade, 0),
  );

  /** Há item que não pode mais ser comprado; é preciso removê-lo para continuar. */
  readonly temIndisponivel = computed(() => this._itens().some((i) => i.disponivel === 0));

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      this._itens.set(slug ? this.ler(slug) : []);
    });
  }

  /** Produtos de vestuário exigem o tamanho escolhido. Retorna falso se o item já está no carrinho. */
  adicionar(produto: Produto, tamanho?: TamanhoProduto): boolean {
    if (this._itens().some((item) => ehItem(item, produto.id, tamanho?.nome))) {
      return false;
    }

    const disponivel = tamanho?.quantidade ?? produto.estoque;
    this.atualizar((itens) => [
      ...itens,
      {
        produtoId: produto.id,
        nome: produto.nome,
        precoCentavos:
          produto.precoDescontoCentavos !== undefined &&
          Number.isInteger(produto.precoDescontoCentavos) &&
          produto.precoDescontoCentavos >= 0 &&
          produto.precoDescontoCentavos < produto.precoCentavos
            ? produto.precoDescontoCentavos
            : produto.precoCentavos,
        imagemUrl: produto.imagemUrl,
        quantidade: 1,
        ...(tamanho && { tamanho: tamanho.nome }),
        ...(disponivel !== undefined && { disponivel }),
      },
    ]);

    return true;
  }

  alterarQuantidade(produtoId: string, quantidade: number, tamanho?: string): void {
    if (quantidade < 1) {
      this.remover(produtoId, tamanho);
      return;
    }
    this.atualizar((itens) =>
      itens.map((i) =>
        ehItem(i, produtoId, tamanho) ? { ...i, quantidade: this.limitar(quantidade, i) } : i,
      ),
    );
  }

  remover(produtoId: string, tamanho?: string): void {
    this.atualizar((itens) => itens.filter((i) => !ehItem(i, produtoId, tamanho)));
  }

  /**
   * Aplica aos itens consultados os preços e tamanhos atuais; quem não está em `naLoja` deixou de
   * ser vendido. Retorna se algum preço mudou ou alguma quantidade precisou ser reduzida.
   */
  atualizarProdutos(
    consultados: ReadonlySet<string>,
    naLoja: ReadonlyMap<string, ProdutoNaLoja>,
  ): boolean {
    let mudou = false;
    this.atualizar((itens) =>
      itens.map((item) => {
        if (!consultados.has(item.produtoId)) return item;
        const { disponivel: _, ...dados } = item;
        const produto = naLoja.get(item.produtoId);
        const precoCentavos = produto?.precoCentavos ?? item.precoCentavos;
        mudou ||= precoCentavos !== item.precoCentavos;
        const semTamanhos = produto && !produto.isVestuario && !item.tamanho;
        if (semTamanhos && produto.estoque === undefined) return { ...dados, precoCentavos };

        const disponivel =
          (semTamanhos
            ? produto.estoque
            : produto?.tamanhos.find(({ nome }) => nome === item.tamanho)?.quantidade) ?? 0;
        const quantidade = disponivel ? Math.min(item.quantidade, disponivel) : item.quantidade;
        mudou ||= quantidade < item.quantidade;
        return { ...dados, precoCentavos, quantidade, disponivel };
      }),
    );
    return mudou;
  }

  limpar(): void {
    this.atualizar(() => []);
  }

  private limitar(qtd: number, item: ItemCarrinho): number {
    return Math.max(1, Math.min(quantidadeMaxima(item), Math.trunc(qtd) || 1));
  }

  private atualizar(fn: (itens: ItemCarrinho[]) => ItemCarrinho[]): void {
    const novos = fn(this._itens());
    this._itens.set(novos);
    const slug = this.tenant.slug();
    if (slug) this.gravar(slug, novos);
  }

  private ler(slug: string): ItemCarrinho[] {
    if (!isPlatformBrowser(this.platformId)) return [];
    try {
      const bruto = localStorage.getItem(`carrinho:${slug}`);
      const dados: unknown = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(dados) ? dados.filter(ehItemValido) : [];
    } catch {
      return [];
    }
  }

  private gravar(slug: string, itens: ItemCarrinho[]): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(`carrinho:${slug}`, JSON.stringify(itens));
    } catch {
      // cota cheia ou armazenamento bloqueado: o carrinho segue em memória
    }
  }
}