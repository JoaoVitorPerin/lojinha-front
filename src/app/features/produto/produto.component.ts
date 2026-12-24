import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { TenantService } from '../../core/tenant/tenant.service';
import { AvaliacaoProduto, ImagemProduto, Produto, TamanhoProduto } from '../../models/produto.model';
import { AvaliacaoComprador, AvaliacaoService } from '../../shared/avaliacao.service';
import { CarouselProdutoComponent } from '../../shared/carousel-produto/carousel-produto.component';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { ProdutoService } from '../catalogo/produto.service';

@Component({
  selector: 'app-produto',
  templateUrl: './produto.component.html',
  styleUrls: ['./produto.component.scss'],
  imports: [CarouselProdutoComponent, CurrencyPipe, DatePipe, HeaderComponent, RouterLink],
})
export class ProdutoComponent {
  protected readonly tenant = inject(TenantService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly produtoService = inject(ProdutoService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly avaliacaoService = inject(AvaliacaoService);
  private readonly platformId = inject(PLATFORM_ID);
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
  protected readonly avaliacoesLocais = signal<AvaliacaoComprador[]>([]);
  protected readonly avaliacoes = computed<AvaliacaoProduto[]>(
    () => {
      const avaliacoes = [
        ...(this.produto()?.avaliacoes ?? []),
        ...this.avaliacoesLocais(),
      ];
      return avaliacoes.sort(
        (avaliacaoA, avaliacaoB) =>
          Date.parse(avaliacaoB.data) - Date.parse(avaliacaoA.data),
      );
    },
  );
  protected readonly mediaAvaliacoes = computed(() => {
    const notas = this.avaliacoes()
      .map((avaliacao) => avaliacao.nota)
      .filter((nota) => Number.isFinite(nota) && nota >= 1 && nota <= 5);
    return notas.length
      ? Math.round((notas.reduce((total, nota) => total + nota, 0) / notas.length) * 10) / 10
      : null;
  });
  protected readonly estrelasMedia = computed(() => Math.round(this.mediaAvaliacoes() ?? 0));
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
    effect(() => {
      const lojaSlug = this.tenant.slug();
      const produtoId = this.produto()?.id;
      if (!isPlatformBrowser(this.platformId) || !lojaSlug || !produtoId) {
        this.avaliacoesLocais.set([]);
        return;
      }

      try {
        this.avaliacoesLocais.set(
          this.avaliacaoService.listar(lojaSlug).filter((avaliacao) => avaliacao.produtoId === produtoId),
        );
      } catch (erro) {
        this.avaliacoesLocais.set([]);
        this.notificacoes.erro(
          erro instanceof Error ? erro.message : 'Não foi possível carregar as avaliações.',
          'Avaliações',
        );
      }
    });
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
