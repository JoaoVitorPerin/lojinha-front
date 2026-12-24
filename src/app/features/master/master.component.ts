import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MasterAuthService } from '../../core/auth/master-auth.service';
import { mensagemErroApi } from '../../core/http/api-error';
import { NotificacaoService } from '../../shared/notificacao.service';
import { LojaMaster, MasterLojasService } from './master-lojas.service';

@Component({
  selector: 'app-master',
  templateUrl: './master.component.html',
  styleUrls: [
    '../admin/admin.component.scss',
    '../admin/layout/admin-layout.component.scss',
    './master.component.scss',
  ],
  imports: [DatePipe, RouterLink],
})
export class MasterComponent {
  private readonly auth = inject(MasterAuthService);
  private readonly lojasService = inject(MasterLojasService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly router = inject(Router);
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
          this.tratarErro(erro, 'Não foi possível carregar as lojas.');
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
        error: (erro: unknown) => this.tratarErro(erro, 'Não foi possível alterar a loja.'),
      });
  }

  protected sair(): void {
    this.auth.encerrar().subscribe(() => this.irParaLogin());
  }

  private tratarErro(erro: unknown, alternativa: string): void {
    console.error(alternativa, erro);
    const semSessao = erro instanceof HttpErrorResponse && [401, 403].includes(erro.status);
    this.notificacoes.erro(
      semSessao
        ? 'Sua sessão terminou. Entre novamente para continuar.'
        : mensagemErroApi(erro, alternativa),
      'Lojas',
    );
    if (semSessao) {
      this.auth.esquecer();
      this.irParaLogin();
    }
  }

  private irParaLogin(): void {
    void this.router.navigate(['/master/login']);
  }
}
