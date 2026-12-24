import { ViewportScroller } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { CardProdutoComponent } from '../../../shared/card-produto/card-produto.component';
import { HeaderComponent } from '../../../shared/header/header.component';
import {
  BuscaService,
  ResultadoBusca,
  TAMANHO_MAXIMO_BUSCA,
  TAMANHO_MINIMO_BUSCA,
} from './busca.service';

const PRODUTOS_POR_PAGINA = 24;
const PAGINA_MAXIMA = 1000;

@Component({
  selector: 'app-busca',
  templateUrl: './busca.component.html',
  styleUrls: ['./busca.component.scss'],
  imports: [CardProdutoComponent, HeaderComponent, RouterLink],
})
export class BuscaComponent {
  protected readonly tenant = inject(TenantService);
  private readonly buscaService = inject(BuscaService);
  private readonly rolagem = inject(ViewportScroller);
  private readonly parametros = toSignal(inject(ActivatedRoute).queryParamMap);

  protected readonly termo = computed(() =>
    (this.parametros()?.get('q') ?? '').trim().slice(0, TAMANHO_MAXIMO_BUSCA),
  );
  protected readonly termoCurto = computed(() => this.termo().length < TAMANHO_MINIMO_BUSCA);
  protected readonly pagina = computed(() => {
    const pagina = Number(this.parametros()?.get('pagina'));
    return Number.isInteger(pagina) && pagina >= 1 && pagina <= PAGINA_MAXIMA ? pagina : 1;
  });

  private readonly consulta = computed(() => ({
    slug: this.tenant.slug(),
    termo: this.termo(),
    pagina: this.pagina(),
  }));
  /** null enquanto carrega. */
  protected readonly resultado = toSignal<ResultadoBusca | 'erro' | null, null>(
    toObservable(this.consulta).pipe(
      switchMap(({ slug, termo, pagina }) =>
        slug && termo.length >= TAMANHO_MINIMO_BUSCA
          ? this.buscaService.buscar(slug, termo, { pagina, tamanho: PRODUTOS_POR_PAGINA }).pipe(
              catchError((erro: unknown) => {
                console.error('Não foi possível buscar os produtos.', erro);
                return of('erro' as const);
              }),
              startWith(null),
            )
          : of(null),
      ),
    ),
    { initialValue: null },
  );
  protected readonly totalPaginas = computed(() => {
    const resultado = this.resultado();
    return resultado && resultado !== 'erro'
      ? Math.min(Math.ceil(resultado.total / PRODUTOS_POR_PAGINA), PAGINA_MAXIMA)
      : 0;
  });

  protected irAoTopo(): void {
    this.rolagem.scrollToPosition([0, 0]);
  }
}
