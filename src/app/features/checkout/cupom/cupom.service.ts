import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { finalize, map, timeout } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { mensagemErroApi } from '../../../core/http/api-error';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Cupom, cupomDaApi, descontoDoCupom } from '../../../models/cupom.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../carrinho/carrinho.service';

const TITULO = 'Cupom';

/** Cupom escolhido para o carrinho da loja. Só o código fica salvo; as regras vêm sempre da API. */
@Injectable({ providedIn: 'root' })
export class CupomService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly tenant = inject(TenantService);
  private readonly carrinho = inject(CarrinhoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly noNavegador = isPlatformBrowser(inject(PLATFORM_ID));

  readonly cupom = signal<Cupom | null>(null);
  readonly consultando = signal(false);

  /** Quanto falta em produtos para atingir o valor mínimo do cupom. */
  readonly faltaCentavos = computed(() =>
    Math.max(0, (this.cupom()?.minimoCentavos ?? 0) - this.carrinho.totalExibicaoCentavos()),
  );
  /** O cupom que vale para o total atual; é o que segue no pedido. */
  readonly aplicado = computed(() => (this.faltaCentavos() ? null : this.cupom()));
  readonly descontoCentavos = computed(() => {
    const cupom = this.aplicado();
    return cupom ? descontoDoCupom(cupom, this.carrinho.totalExibicaoCentavos()) : 0;
  });
  readonly totalCentavos = computed(
    () => this.carrinho.totalExibicaoCentavos() - this.descontoCentavos(),
  );

  constructor() {
    effect(() => {
      this.tenant.slug();
      this.cupom.set(null);
    });
  }

  aplicar(digitado: string): void {
    const codigo = digitado.trim();
    if (!codigo) {
      this.notificacoes.aviso('Informe um cupom para aplicar.', TITULO);
      return;
    }
    this.consultar(codigo, false);
  }

  /** Busca de novo o cupom salvo, que pode ter mudado ou vencido desde a última visita. */
  conferir(): void {
    const codigo = this.cupom()?.codigo ?? this.lerCodigo();
    if (codigo) this.consultar(codigo, true);
  }

  remover(): void {
    this.cupom.set(null);
    this.gravarCodigo(null);
  }

  private consultar(codigo: string, jaEscolhido: boolean): void {
    const slug = this.tenant.slug();
    if (!slug || !this.noNavegador || this.consultando()) return;

    this.consultando.set(true);
    this.http
      .get<unknown>(
        `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/coupons/${encodeURIComponent(codigo)}`,
      )
      .pipe(
        timeout(8000),
        map(cupomDaApi),
        finalize(() => this.consultando.set(false)),
      )
      .subscribe({
        next: (cupom) => {
          if (this.tenant.slug() !== slug) return;
          this.cupom.set(cupom);
          this.gravarCodigo(cupom.codigo);
        },
        error: (erro: unknown) => {
          if (this.tenant.slug() !== slug) return;
          console.error('Não foi possível conferir o cupom.', erro);
          const recusado = erro instanceof HttpErrorResponse && erro.status === 404;
          if (jaEscolhido && recusado) {
            this.remover();
            this.notificacoes.aviso(`O cupom ${codigo} não vale mais e foi removido.`, TITULO);
            return;
          }
          this.notificacoes.erro(
            erro instanceof HttpErrorResponse && erro.status === 429
              ? 'Muitas tentativas. Aguarde um minuto e tente novamente.'
              : recusado
                ? mensagemErroApi(erro, 'Cupom inválido.')
                : 'Não foi possível conferir o cupom. Tente novamente.',
            TITULO,
          );
        },
      });
  }

  private chave(): string {
    return `cupom:${this.tenant.slug()}`;
  }

  private lerCodigo(): string | null {
    if (!this.noNavegador) return null;
    try {
      const codigo = localStorage.getItem(this.chave());
      return codigo && /^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(codigo) ? codigo : null;
    } catch {
      return null;
    }
  }

  private gravarCodigo(codigo: string | null): void {
    if (!this.noNavegador) return;
    try {
      if (codigo) localStorage.setItem(this.chave(), codigo);
      else localStorage.removeItem(this.chave());
    } catch {
      // Armazenamento bloqueado: o cupom vale só enquanto a página estiver aberta.
    }
  }
}
