import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, combineLatest, map, of, switchMap } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Categoria } from '../../../models/categoria.model';
import { Produto } from '../../../models/produto.model';
import { CardProdutoComponent } from '../../../shared/card-produto/card-produto.component';
import { HeaderComponent } from '../../../shared/header/header.component';
import { CategoriaService } from '../categoria.service';
import { filtrarProdutos } from '../filtrar-produtos';
import { ProdutoService } from '../produto.service';

interface Catalogo {
  categorias: Categoria[];
  produtos: Produto[];
}

@Component({
  selector: 'app-categoria',
  templateUrl: './categoria.component.html',
  styleUrls: ['./categoria.component.scss'],
  imports: [CardProdutoComponent, HeaderComponent, RouterLink],
})
export class CategoriaComponent {
  protected readonly tenant = inject(TenantService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly produtoService = inject(ProdutoService);
  protected readonly termoBusca = signal('');
  private readonly categoriaSlug = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('categoriaSlug'))),
    { initialValue: null },
  );

  /** null enquanto carrega. */
  protected readonly catalogo = toSignal<Catalogo | 'erro' | null, null>(
    toObservable(this.tenant.slug).pipe(
      switchMap((slug) =>
        slug
          ? combineLatest({
              categorias: this.categoriaService.listar(slug),
              produtos: this.produtoService.listar(slug),
            }).pipe(catchError(() => of('erro' as const)))
          : of(null),
      ),
    ),
    { initialValue: null },
  );
  protected readonly categoria = computed(() => {
    const catalogo = this.catalogo();
    if (!catalogo || catalogo === 'erro') return null;
    return catalogo.categorias.find(({ slug }) => slug === this.categoriaSlug()) ?? null;
  });
  protected readonly produtos = computed(() => {
    const catalogo = this.catalogo();
    const categoria = this.categoria();
    if (!catalogo || catalogo === 'erro' || !categoria) return [];
    return filtrarProdutos(
      catalogo.produtos.filter((produto) => produto.categoriaId === categoria.id),
      this.termoBusca(),
    );
  });
}
