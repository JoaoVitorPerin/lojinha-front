import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, merge, switchMap, tap, timer } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminPedidoService, ResumoPedidos } from './admin-pedido.service';
import { SomAvisoService } from './som-aviso.service';

const INTERVALO_MS = 30_000;

/** Consulta a loja enquanto o painel está aberto, em qualquer aba dele, e avisa os pedidos novos. */
@Injectable()
export class AvisoPedidosService {
  private readonly pedidoService = inject(AdminPedidoService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly som = inject(SomAvisoService);
  private readonly consultarAgora = new Subject<void>();

  readonly aguardando = signal(0);
  /** Pedidos que chegaram depois que a lista foi carregada pela última vez. */
  readonly novos = signal(0);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    toObservable(inject(TenantService).slug)
      .pipe(
        switchMap((slug) => (slug ? this.acompanhar(slug) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /** Atualiza o contador sem esperar a próxima consulta. */
  atualizar(): void {
    this.consultarAgora.next();
  }

  marcarVistos(): void {
    this.novos.set(0);
  }

  private acompanhar(slug: string): Observable<ResumoPedidos> {
    // A primeira resposta é só o ponto de partida: pedidos antigos aparecem no contador, sem som.
    let ultimoNumero: number | null = null;
    this.aguardando.set(0);
    this.novos.set(0);

    return merge(timer(0, INTERVALO_MS), this.consultarAgora).pipe(
      switchMap(() =>
        this.pedidoService.resumo(slug).pipe(
          catchError((erro: unknown) => {
            this.tratarErro(slug, erro);
            return EMPTY;
          }),
        ),
      ),
      tap((resumo) => {
        this.aguardando.set(resumo.aguardando);
        if (ultimoNumero !== null && resumo.ultimoNumero > ultimoNumero) {
          this.avisar(resumo.ultimoNumero, resumo.ultimoNumero - ultimoNumero);
        }
        ultimoNumero = resumo.ultimoNumero;
      }),
    );
  }

  private avisar(numero: number, quantidade: number): void {
    this.novos.update((novos) => novos + quantidade);
    this.som.tocar();
    this.notificacoes.informacao(
      quantidade === 1 ? `Chegou o pedido #${numero}.` : `Chegaram ${quantidade} pedidos novos.`,
      'Pedido novo',
    );
  }

  private tratarErro(slug: string, erro: unknown): void {
    // Sem acesso, o painel deixaria de avisar em silêncio; as demais falhas são tentadas de novo.
    if (erro instanceof HttpErrorResponse && (erro.status === 401 || erro.status === 403)) {
      this.sessao.tratarErro(slug, erro, 'Sua sessão terminou. Entre novamente.', 'Pedidos');
      return;
    }
    console.error('Não foi possível verificar se há pedidos novos.', erro);
  }
}
