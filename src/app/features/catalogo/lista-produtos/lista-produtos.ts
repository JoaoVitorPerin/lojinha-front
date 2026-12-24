import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ProdutoService } from '../produto.service';
import { BannerService } from '../banner.service';
import { CarouselProdutoComponent } from '../../../shared/carousel-produto/carousel-produto.component';
import { CarouselBannerComponent } from '../../../shared/carousel-banner/carousel-banner.component';
import { BeneficiosLojaComponent } from '../../../shared/beneficios-loja/beneficios-loja.component';
import { HeaderComponent } from '../../../shared/header/header.component';

@Component({
  selector: 'app-lista-produtos',
    templateUrl: './lista-produtos.html',
  styleUrls: ['./lista-produtos.scss'],
  standalone: true,
  imports: [BeneficiosLojaComponent, CarouselBannerComponent, CarouselProdutoComponent, HeaderComponent],
})

export class ListaProdutos {
  protected readonly tenant = inject(TenantService);
  private readonly produtoService = inject(ProdutoService);
  private readonly bannerService = inject(BannerService);
  private readonly termoBusca = signal('');

  protected readonly banners = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.bannerService.listar(loja.id) : of([]))),
    ),
    { initialValue: [] },
  );

  protected readonly produtos = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.produtoService.listar(loja.slug) : of([]))),
    ),
    { initialValue: [] },
  );

  protected readonly produtosFiltrados = computed(() => {
    const termo = this.termoBusca().trim().toLocaleLowerCase('pt-BR');
    if (!termo) return this.produtos();

    return this.produtos().filter((produto) =>
      `${produto.nome} ${produto.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo),
    );
  });

  protected readonly produtosEmOferta = computed(() =>
    this.produtosFiltrados().filter(
      (produto) =>
        produto.precoDescontoCentavos !== undefined &&
        produto.precoDescontoCentavos < produto.precoCentavos,
    ),
  );

  protected atualizarBusca(termo: string): void {
    this.termoBusca.set(termo);
  }
}