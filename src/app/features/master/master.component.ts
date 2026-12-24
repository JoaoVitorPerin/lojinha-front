import { DatePipe } from '@angular/common';
import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { NotificacaoService } from '../../shared/notificacao.service';
import { LojaMaster, MasterLojasService } from './master-lojas.service';
import { MasterSessaoService } from './master-sessao.service';

@Component({
  selector: 'app-master',
  templateUrl: './master.component.html',
  styleUrls: [
    '../admin/admin.component.scss',
    './master.component.scss',
  ],
  imports: [DatePipe, RouterLink],
})
export class MasterComponent {
  private readonly sessao = inject(MasterSessaoService);
  private readonly lojasService = inject(MasterLojasService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly lojas = signal<LojaMaster[]>([]);
  protected readonly suspensas = computed(
    () => this.lojas().filter(({ suspensaEm }) => suspensaEm).length,
  );
  protected readonly salvando = signal(false);

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    this.estado.set('carregando');
    this.lojasService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (lojas) => {
          this.lojas.set(lojas);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(erro, 'Não foi possível carregar as lojas.');
        },
      });
  }

  protected alternar(loja: LojaMaster): void {
    if (this.salvando()) return;
    const ativar = !!loja.suspensaEm;
    if (
      !ativar &&
      !window.confirm(
        `Suspender "${loja.nome}"? A loja e o painel dela saem do ar até você reativar. Nenhum dado é apagado.`,
      )
    ) {
      return;
    }

    this.salvando.set(true);
    this.lojasService
      .definirAtiva(loja.id, ativar)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (salva) => {
          this.lojas.update((lojas) => lojas.map((item) => (item.id === salva.id ? salva : item)));
          this.notificacoes.sucesso(
            `A loja "${salva.nome}" foi ${salva.suspensaEm ? 'suspensa' : 'reativada'}.`,
            'Lojas',
          );
        },
        error: (erro: unknown) => this.sessao.tratarErro(erro, 'Não foi possível alterar a loja.'),
      });
  }
}
