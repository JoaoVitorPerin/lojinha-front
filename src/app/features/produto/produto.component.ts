import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  exhaustMap,
  map,
  of,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { TenantService } from '../../core/tenant/tenant.service';
import { AUTOR_ANONIMO, AvaliacoesDoProduto } from '../../models/avaliacao.model';
import { ImagemProduto, Produto, TamanhoProduto } from '../../models/produto.model';
import { AvaliacaoService } from '../../shared/avaliacao.service';
import { CarouselProdutoComponent } from '../../shared/carousel-produto/carousel-produto.component';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { ProdutoService } from '../catalogo/produto.service';

@Component({
  selector: 'app-produto',
  templateUrl: './produto.component.html',
  styleUrls: ['./produto.component.scss'],
  imports: [CarouselProdutoComponent, CurrencyPipe, DatePipe, DecimalPipe, HeaderComponent, RouterLink],
})
export class ProdutoComponent {
  protected readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly produtoService = inject(ProdutoService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly avaliacaoService = inject(AvaliacaoService);
  private readonly produtoId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('produtoId'))),
    { initialValue: null },
  );
  protected readonly produtos = toSignal(
    toObservable(this.tenant.loja).pipe(
      switchMap((loja) => (loja ? this.produtoService.listar(loja.slug) : of(null))),
    ),
    { initialValue: null },
  );
  protected readonly produto = computed(
    () => this.produtos()?.find((produto) => produto.id === this.produtoId()) ?? null,
  );
  protected readonly produtosRelacionados = computed(
    () => this.produtos()?.filter((produto) => produto.id !== this.produtoId()) ?? [],
  );
  protected readonly avaliacoes = signal<AvaliacoesDoProduto | null>(null);
  protected readonly estadoAvaliacoes = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  private readonly pedirAvaliacoes = new Subject<void>();
  protected readonly estrelasMedia = computed(() => Math.round(this.avaliacoes()?.media ?? 0));
  protected readonly autorAnonimo = AUTOR_ANONIMO;
  protected readonly imagens = computed<ImagemProduto[]>(() => {
    const { imagens, imagemUrl } = this.produto() ?? {};
    if (imagens) return imagens;
    return imagemUrl ? [{ id: imagemUrl, url: imagemUrl, miniaturaUrl: imagemUrl }] : [];
  });
  private readonly imagemSelecionadaId = signal<string | null>(null);
  /** A escolhida pelo cliente ou, se ela não for deste produto, a primeira. */
  protected readonly imagemPrincipal = computed(
    () =>
      this.imagens().find(({ id }) => id === this.imagemSelecionadaId()) ??
      this.imagens()[0] ??
      null,
  );
  protected readonly esgotado = computed(() => {
    const { isVestuario, tamanhos, estoque } = this.produto() ?? {};
    if (!isVestuario) return estoque === 0;
    return !tamanhos?.some(({ quantidade }) => quantidade > 0);
  });
  /** Volta a ficar vazio quando o cliente abre outro produto. */
  private readonly tamanhoEscolhido = linkedSignal<string | null, string | null>({
    source: this.produtoId,
    computation: () => null,
  });
  /** O escolhido pelo cliente ou, se o produto só tem um tamanho, ele mesmo. */
  protected readonly tamanho = computed<TamanhoProduto | null>(() => {
    const tamanhos = this.produto()?.tamanhos ?? [];
    const escolhido =
      tamanhos.length === 1
        ? tamanhos[0]
        : tamanhos.find(({ nome }) => nome === this.tamanhoEscolhido());
    return escolhido?.quantidade ? escolhido : null;
  });
  /** Avisa junto aos tamanhos quando o cliente tenta comprar sem escolher um. */
  protected readonly faltaTamanho = linkedSignal({
    source: this.produtoId,
    computation: () => false,
  });
  protected readonly oferta = computed(() => {
    const produto = this.produto();
    const precoDesconto = produto?.precoDescontoCentavos;

    if (
      !produto ||
      produto.precoCentavos <= 0 ||
      precoDesconto === undefined ||
      !Number.isInteger(precoDesconto) ||
      precoDesconto < 0 ||
      precoDesconto >= produto.precoCentavos
    ) {
      return null;
    }

    return {
      precoOriginalCentavos: produto.precoCentavos,
      precoDescontoCentavos: precoDesconto,
      percentual: Math.round((1 - precoDesconto / produto.precoCentavos) * 100),
    };
  });

  constructor() {
    toObservable(computed(() => this.produto()?.id))
      .pipe(
        // Trocar de produto descarta a resposta do anterior que ainda não chegou.
        switchMap((produtoId) => {
          this.avaliacoes.set(null);
          this.estadoAvaliacoes.set('carregando');
          const slug = this.tenant.slug();
          return slug && produtoId
            ? this.pedirAvaliacoes.pipe(
                startWith(undefined),
                exhaustMap(() => this.buscarAvaliacoes(slug, produtoId)),
              )
            : EMPTY;
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** Traz as avaliações seguintes ou, depois de uma falha, tenta de novo. */
  carregarMaisAvaliacoes(): void {
    this.pedirAvaliacoes.next();
  }

  selecionarImagem(imagem: ImagemProduto): void {
    this.imagemSelecionadaId.set(imagem.id);
  }

  selecionarTamanho(nome: string): void {
    this.tamanhoEscolhido.set(nome);
    this.faltaTamanho.set(false);
  }

  adicionarAoCarrinho(): void {
    const produto = this.produto();
    if (!produto) return;

    this.adicionarProdutoComNotificacao(produto);
  }

  comprarAgora(): void {
    const produto = this.produto();
    const slug = this.tenant.slug();
    if (!produto || !slug || !this.adicionarProdutoComNotificacao(produto)) return;

    void this.router.navigate(['/', slug, 'checkout', 'carrinho']);
  }

  private buscarAvaliacoes(slug: string, produtoId: string): Observable<unknown> {
    const atuais = this.avaliacoes()?.itens ?? [];
    this.estadoAvaliacoes.set('carregando');
    return this.avaliacaoService.listar(slug, produtoId, atuais.at(-1)?.id).pipe(
      tap((pagina) => {
        this.avaliacoes.set({ ...pagina, itens: [...atuais, ...pagina.itens] });
        this.estadoAvaliacoes.set('pronto');
      }),
      catchError((erro: unknown) => {
        console.error('Não foi possível carregar as avaliações.', erro);
        this.estadoAvaliacoes.set('erro');
        return EMPTY;
      }),
    );
  }

  /** Retorna falso quando falta escolher o tamanho. */
  private adicionarProdutoComNotificacao(produto: Produto): boolean {
    const tamanho = this.tamanho() ?? undefined;
    if (produto.isVestuario && !tamanho) {
      this.faltaTamanho.set(true);
      return false;
    }

    if (this.carrinho.adicionar(produto, tamanho)) {
      this.notificacoes.sucesso('Produto adicionado ao carrinho.');
      return true;
    }

    this.notificacoes.informacao(
      `Este ${tamanho ? 'tamanho' : 'produto'} já está no carrinho. Altere a quantidade por lá.`,
      'Carrinho',
    );
    return true;
  }
}
