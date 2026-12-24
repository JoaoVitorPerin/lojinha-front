import { DatePipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { SessaoClienteService } from '../../../core/auth/sessao-cliente.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ProdutoAvaliavel } from '../../../models/avaliacao.model';
import { AvaliacaoService } from '../../../shared/avaliacao.service';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';

type OrdenacaoAvaliacoes = 'recentes' | 'antigos';

@Component({
  selector: 'app-avaliacoes',
  templateUrl: './avaliacoes.component.html',
  styleUrls: ['./avaliacoes.component.scss'],
  imports: [DatePipe, DialogModule, HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class AvaliacoesComponent {
  protected readonly tenant = inject(TenantService);
  private readonly avaliacaoService = inject(AvaliacaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly sessao = inject(SessaoClienteService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  private readonly pendentes = signal<ProdutoAvaliavel[]>([]);
  protected readonly avaliados = signal(0);
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly ordenacao = signal<OrdenacaoAvaliacoes>('recentes');
  protected readonly produtoSelecionado = signal<ProdutoAvaliavel | null>(null);
  protected readonly modalVisivel = signal(false);
  protected readonly notaSelecionada = signal(0);
  protected readonly anonimo = signal(false);
  protected readonly enviando = signal(false);

  protected readonly formulario = this.formBuilder.nonNullable.group({
    titulo: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    comentario: ['', [Validators.maxLength(1000)]],
  });

  /** A API envia da compra mais recente à mais antiga. */
  protected readonly produtosAvaliaveis = computed(() =>
    this.ordenacao() === 'recentes' ? this.pendentes() : [...this.pendentes()].reverse(),
  );

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      if (isPlatformBrowser(this.platformId)) untracked(() => this.carregar(slug));
    });
  }

  abrirAvaliacao(produto: ProdutoAvaliavel): void {
    this.produtoSelecionado.set(produto);
    this.notaSelecionada.set(0);
    this.anonimo.set(false);
    this.formulario.reset();
    this.modalVisivel.set(true);
  }

  fecharAvaliacao(): void {
    this.modalVisivel.set(false);
    this.produtoSelecionado.set(null);
    this.formulario.reset();
    this.notaSelecionada.set(0);
  }

  selecionarNota(nota: number): void {
    if (Number.isInteger(nota) && nota >= 1 && nota <= 5) {
      this.notaSelecionada.set(nota);
    }
  }

  atualizarOrdenacao(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    if (valor === 'recentes' || valor === 'antigos') this.ordenacao.set(valor);
  }

  salvarAvaliacao(): void {
    this.formulario.markAllAsTouched();
    const produto = this.produtoSelecionado();
    const slug = this.tenant.slug();
    if (this.formulario.invalid || !this.notaSelecionada() || !produto || !slug || this.enviando()) {
      return;
    }

    const { titulo, comentario } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.avaliacaoService
      .criar(slug, {
        produtoId: produto.produtoId,
        nota: this.notaSelecionada(),
        titulo: titulo.trim(),
        ...(comentario.trim() && { comentario: comentario.trim() }),
        anonimo: this.anonimo(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: () => {
          this.pendentes.update((produtos) =>
            produtos.filter(({ produtoId }) => produtoId !== produto.produtoId),
          );
          this.avaliados.update((total) => total + 1);
          this.fecharAvaliacao();
          this.notificacoes.sucesso('Sua avaliação foi publicada. Obrigado!', 'Avaliação');
        },
        error: (erro: unknown) => {
          this.tratarErro(slug, erro, 'Não foi possível enviar sua avaliação.');
          // Já avaliado em outra aba ou pedido alterado pela loja: a lista mostrada está velha.
          if (erro instanceof HttpErrorResponse && erro.status === 409) {
            this.fecharAvaliacao();
            this.carregar(slug);
          }
        },
      });
  }

  carregarNovamente(): void {
    this.carregar(this.tenant.slug());
  }

  private carregar(slug: string | null): void {
    this.pendentes.set([]);
    this.avaliados.set(0);
    this.erroCarregamento.set(false);
    this.carregando.set(!!slug);
    if (!slug) return;

    this.avaliacaoService
      .pendentes(slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: ({ pendentes, avaliados }) => {
          this.pendentes.set(pendentes);
          this.avaliados.set(avaliados);
        },
        error: (erro: unknown) => {
          this.erroCarregamento.set(true);
          this.tratarErro(slug, erro, 'Não foi possível carregar as avaliações.');
        },
      });
  }

  private tratarErro(slug: string, erro: unknown, alternativa: string): void {
    this.sessao.tratarErro(slug, erro, alternativa, 'Avaliações', 'minha-conta/avaliacoes');
  }
}
