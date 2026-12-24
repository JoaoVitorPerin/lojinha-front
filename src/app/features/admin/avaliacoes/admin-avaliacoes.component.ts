import { DatePipe } from '@angular/common';
import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { AUTOR_ANONIMO } from '../../../models/avaliacao.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminAvaliacaoService, AvaliacaoAdmin } from './admin-avaliacao.service';

@Component({
  selector: 'app-admin-avaliacoes',
  templateUrl: './admin-avaliacoes.component.html',
  styleUrls: ['../admin.component.scss', './admin-avaliacoes.component.scss'],
  imports: [DatePipe, RouterLink],
})
export class AdminAvaliacoesComponent {
  protected readonly tenant = inject(TenantService);
  private readonly avaliacaoService = inject(AdminAvaliacaoService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly autorAnonimo = AUTOR_ANONIMO;
  protected readonly avaliacoes = signal<AvaliacaoAdmin[]>([]);
  protected readonly temMais = signal(false);
  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly salvandoId = signal<string | null>(null);

  constructor() {
    afterNextRender(() => this.carregar());
  }

  /** Traz a primeira página ou as avaliações seguintes às já exibidas. */
  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;
    this.estado.set('carregando');
    this.avaliacaoService
      .listar(slug, this.avaliacoes().at(-1)?.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ itens, temMais }) => {
          this.avaliacoes.update((atuais) => [...atuais, ...itens]);
          this.temMais.set(temMais);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível carregar as avaliações.',
            'Avaliações',
          );
        },
      });
  }

  protected alternarVisibilidade({ id, oculta }: AvaliacaoAdmin): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvandoId()) return;
    this.salvandoId.set(id);
    this.avaliacaoService
      .mudarVisibilidade(slug, id, !oculta)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvandoId.set(null)),
      )
      .subscribe({
        next: () => {
          this.avaliacoes.update((atuais) =>
            atuais.map((atual) => (atual.id === id ? { ...atual, oculta: !oculta } : atual)),
          );
          this.notificacoes.sucesso(
            oculta ? 'A avaliação voltou a aparecer na loja.' : 'A avaliação não aparece mais na loja.',
            'Avaliações',
          );
        },
        error: (erro: unknown) =>
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível atualizar a avaliação.',
            'Avaliações',
          ),
      });
  }
}
