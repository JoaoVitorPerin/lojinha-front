import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable, finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import {
  Categoria,
  MAXIMO_CATEGORIAS_MENU,
  categoriasDoMenu,
} from '../../../models/categoria.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminCategoriaService } from './admin-categoria.service';

@Component({
  selector: 'app-admin-categorias',
  templateUrl: './admin-categorias.component.html',
  styleUrls: ['../admin.component.scss', './admin-categorias.component.scss'],
  imports: [ReactiveFormsModule],
})
export class AdminCategoriasComponent {
  private readonly tenant = inject(TenantService);
  private readonly categoriaService = inject(AdminCategoriaService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly maximoMenu = MAXIMO_CATEGORIAS_MENU;
  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly menu = computed(() => categoriasDoMenu(this.categorias()));
  protected readonly renomeando = signal<Categoria | null>(null);
  protected readonly salvando = signal(false);
  /** O erro só aparece ao tentar salvar; sair do campo vazio depois de cadastrar não é erro. */
  private readonly tentouSalvar = signal(false);
  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    nome: ['', [Validators.required, Validators.pattern(/[\p{L}\p{N}]/u), Validators.maxLength(40)]],
  });

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;

    this.estado.set('carregando');
    this.categoriaService
      .listar(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (categorias) => {
          this.categorias.set(categorias);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível carregar as categorias.',
            'Categorias',
          );
        },
      });
  }

  protected nomeInvalido(): boolean {
    return this.tentouSalvar() && this.formulario.controls.nome.invalid;
  }

  protected iniciarRenomeacao(categoria: Categoria): void {
    this.tentouSalvar.set(false);
    this.renomeando.set(categoria);
    this.formulario.reset({ nome: categoria.nome });
  }

  protected cancelarRenomeacao(): void {
    this.tentouSalvar.set(false);
    this.renomeando.set(null);
    this.formulario.reset();
  }

  protected salvar(): void {
    this.tentouSalvar.set(true);
    if (this.formulario.invalid) return;

    const nome = this.formulario.getRawValue().nome.trim();
    const atual = this.renomeando();
    this.executar(
      (slug) =>
        atual
          ? this.categoriaService.renomear(slug, atual.id, nome)
          : this.categoriaService.criar(slug, nome),
      (salva) => {
        this.categorias.update((categorias) =>
          [...categorias.filter(({ id }) => id !== salva.id), salva].sort((a, b) =>
            a.slug < b.slug ? -1 : 1,
          ),
        );
        this.cancelarRenomeacao();
        this.notificacoes.sucesso(`A categoria "${salva.nome}" foi salva.`, 'Categorias');
      },
      'Não foi possível salvar a categoria.',
    );
  }

  /** Quem entra no menu vai para o fim da fila; quem sai abre espaço para outra. */
  protected alternarMenu(categoria: Categoria, evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const ids = this.menu().map(({ id }) => id);
    const novos = ids.includes(categoria.id)
      ? ids.filter((id) => id !== categoria.id)
      : [...ids, categoria.id];
    // A marcação só muda quando a API confirmar.
    campo.checked = categoria.posicaoMenu !== undefined;

    this.executar(
      (slug) => this.categoriaService.definirMenu(slug, novos),
      (categorias) => this.categorias.set(categorias),
      'Não foi possível atualizar o menu da loja.',
    );
  }

  protected excluir(categoria: Categoria): void {
    if (
      !window.confirm(
        `Excluir a categoria "${categoria.nome}"? Os produtos dela continuam na loja, sem categoria.`,
      )
    ) {
      return;
    }

    this.executar(
      (slug) => this.categoriaService.excluir(slug, categoria.id),
      () => {
        this.categorias.update((categorias) => categorias.filter(({ id }) => id !== categoria.id));
        if (this.renomeando()?.id === categoria.id) this.cancelarRenomeacao();
        this.notificacoes.sucesso(`A categoria "${categoria.nome}" foi excluída.`, 'Categorias');
      },
      'Não foi possível excluir a categoria.',
    );
  }

  private executar<T>(
    operacao: (slug: string) => Observable<T>,
    aoConcluir: (resultado: T) => void,
    mensagemErro: string,
  ): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvando()) return;

    this.salvando.set(true);
    operacao(slug)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: aoConcluir,
        error: (erro: unknown) =>
          this.sessao.tratarErro(slug, erro, mensagemErro, 'Categorias'),
      });
  }
}
