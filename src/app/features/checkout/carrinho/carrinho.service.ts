import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { Produto } from '../../../models/produto.model';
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
    i.quantidade <= QTD_MAXIMA
  );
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

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      this._itens.set(slug ? this.ler(slug) : []);
    });
  }

  adicionar(produto: Produto, quantidade = 1): void {
    this.atualizar((itens) => {
      const existente = itens.find((i) => i.produtoId === produto.id);
      if (existente) {
        return itens.map((i) =>
          i.produtoId === produto.id
            ? {
                ...i,
                imagemUrl: i.imagemUrl ?? produto.imagemUrl,
                quantidade: this.limitar(i.quantidade + quantidade),
              }
            : i,
        );
      }
      return [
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
          quantidade: this.limitar(quantidade),
        },
      ];
    });
  }

  alterarQuantidade(produtoId: string, quantidade: number): void {
    if (quantidade < 1) {
      this.remover(produtoId);
      return;
    }
    this.atualizar((itens) =>
      itens.map((i) =>
        i.produtoId === produtoId ? { ...i, quantidade: this.limitar(quantidade) } : i,
      ),
    );
  }

  remover(produtoId: string): void {
    this.atualizar((itens) => itens.filter((i) => i.produtoId !== produtoId));
  }

  limpar(): void {
    this.atualizar(() => []);
  }

  private limitar(qtd: number): number {
    return Math.min(QTD_MAXIMA, Math.max(1, Math.trunc(qtd) || 1));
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