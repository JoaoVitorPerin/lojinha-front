import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounce, map, of, switchMap, timer } from 'rxjs';
import { PaginaPedidos, Pedido } from '../models/pedido.model';
import { FiltroPedidos } from './pedido-api';

const ESPERA_DIGITACAO_MS = 300;

interface Carga {
  /** Traz os pedidos seguintes, em vez de recomeçar a lista. */
  mais: boolean;
  esperaMs: number;
}

/**
 * Lista de pedidos filtrada pela API e carregada aos poucos, usada na conta do cliente e no painel.
 * Crie em um contexto de injeção e chame `recarregar` quando a página estiver no navegador.
 */
export class ListaPedidos {
  readonly pedidos = signal<Pedido[]>([]);
  readonly temMais = signal(false);
  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly carregandoMais = signal(false);
  readonly filtro = signal<FiltroPedidos>({});
  private readonly cargas = new Subject<Carga>();

  constructor(
    listar: (filtro: FiltroPedidos) => Observable<PaginaPedidos>,
    aoFalhar: (erro: unknown) => void,
  ) {
    this.cargas
      .pipe(
        debounce(({ esperaMs }) => (esperaMs ? timer(esperaMs) : of(0))),
        // Mudar o filtro descarta a resposta anterior que ainda não chegou.
        switchMap(({ mais }) =>
          listar({ ...this.filtro(), ...(mais && { antes: this.pedidos().at(-1)?.numero }) }).pipe(
            map((pagina) => ({ mais, pagina })),
            catchError((erro: unknown) => {
              this.carregandoMais.set(false);
              if (!mais) this.estado.set('erro');
              aoFalhar(erro);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((resposta) => {
        if (!resposta) return;
        const { mais, pagina } = resposta;
        this.pedidos.update((atuais) => (mais ? [...atuais, ...pagina.itens] : pagina.itens));
        this.temMais.set(pagina.temMais);
        this.carregandoMais.set(false);
        this.estado.set('pronto');
      });
  }

  recarregar(): void {
    this.iniciar(0);
  }

  filtrar(filtro: Partial<FiltroPedidos>): void {
    this.filtro.update((atual) => ({ ...atual, ...filtro }));
    this.iniciar('busca' in filtro ? ESPERA_DIGITACAO_MS : 0);
  }

  carregarMais(): void {
    if (this.carregandoMais() || this.estado() !== 'pronto') return;
    this.carregandoMais.set(true);
    this.cargas.next({ mais: true, esperaMs: 0 });
  }

  substituir(pedido: Pedido): void {
    this.pedidos.update((pedidos) =>
      pedidos.map((atual) => (atual.id === pedido.id ? pedido : atual)),
    );
  }

  private iniciar(esperaMs: number): void {
    this.estado.set('carregando');
    this.carregandoMais.set(false);
    this.cargas.next({ mais: false, esperaMs });
  }
}
