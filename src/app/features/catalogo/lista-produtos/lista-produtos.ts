import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Carrossel } from '../../../models/pagina-inicial.model';
import { Produto } from '../../../models/produto.model';
import { filtrarProdutos } from '../filtrar-produtos';
import { PaginaInicialService } from '../pagina-inicial.service';
import { ProdutoService } from '../produto.service';
import { CarouselProdutoComponent } from '../../../shared/carousel-produto/carousel-produto.component';
import { CarouselBannerComponent } from '../../../shared/carousel-banner/carousel-banner.component';
import { BeneficiosLojaComponent } from '../../../shared/beneficios-loja/beneficios-loja.component';
import { HeaderComponent } from '../../../shared/header/header.component';

@Component({
  selector: 'app-lista-produtos',
  templateUrl: './lista-produtos.html',
  styleUrls: ['./lista-produtos.scss'],
  imports: [
    BeneficiosLojaComponent,
    CarouselBannerComponent,
    CarouselProdutoComponent,
    HeaderComponent,
  ],
})
export class ListaProdutos {
  protected readonly tenant = inject(TenantService);
  private readonly produtoService = inject(ProdutoService);
  private readonly paginaInicialService = inject(PaginaInicialService);
  protected readonly termoBusca = signal('');

  protected readonly pagina = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.paginaInicialService.carregar(loja.slug) : of(null))),
    ),
    { initialValue: null },
  );

  private readonly produtos = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.produtoService.listar(loja.slug) : of([]))),
    ),
    { initialValue: [] },
  );

  protected readonly carrosseis = computed(() => {
    const produtos = this.produtos();
    if (produtos.length === 0) return [{ titulo: 'Produtos', produtos }];

    // A busca olha a loja inteira, inclusive produtos que não estão em nenhum carrossel.
    const termo = this.termoBusca();
    if (termo.trim()) {
      return [{ titulo: 'Resultados da busca', produtos: filtrarProdutos(produtos, termo) }];
    }

    return (this.pagina()?.carrosseis ?? [])
      .map((carrossel) => ({
        titulo: carrossel.titulo,
        produtos: this.produtosDoCarrossel(carrossel, produtos),
      }))
      .filter((carrossel) => carrossel.produtos.length > 0);
  });

  private produtosDoCarrossel({ tipo, produtoIds }: Carrossel, produtos: Produto[]): Produto[] {
    switch (tipo) {
      case 'novidades':
        return produtos;
      case 'ofertas':
        return produtos.filter(
          ({ precoCentavos, precoDescontoCentavos }) =>
            precoDescontoCentavos !== undefined && precoDescontoCentavos < precoCentavos,
        );
      case 'selecionados':
        // Produtos desativados não vêm na lista da loja e por isso ficam de fora.
        return produtoIds.flatMap((id) => produtos.find((produto) => produto.id === id) ?? []);
    }
  }
}
