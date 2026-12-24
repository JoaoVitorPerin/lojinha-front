import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { Subject, catchError, distinctUntilChanged, map, of, switchMap, timer } from 'rxjs';
import {
  BuscaService,
  TAMANHO_MAXIMO_BUSCA,
  TAMANHO_MINIMO_BUSCA,
} from '../../features/catalogo/busca/busca.service';
import { Produto } from '../../models/produto.model';

const ESPERA_DIGITACAO_MS = 250;
const SUGESTOES = 6;

/** Barra de busca da loja, com sugestões enquanto o cliente digita. */
@Component({
  selector: 'app-busca-produtos',
  templateUrl: './busca-produtos.component.html',
  styleUrls: ['./busca-produtos.component.scss'],
  imports: [CurrencyPipe, RouterLink],
  host: {
    '(document:pointerdown)': 'fecharSeFora($event.target)',
    '(focusout)': 'fecharSeFora($event.relatedTarget)',
    '(keydown.escape)': 'escapar($event)',
    '(keydown.arrowdown)': 'moverFoco($event, 1)',
    '(keydown.arrowup)': 'moverFoco($event, -1)',
  },
})
export class BuscaProdutosComponent {
  readonly lojaSlug = input.required<string>();
  /** Termo já pesquisado, na página de busca. */
  readonly termo = input('');

  private readonly buscaService = inject(BuscaService);
  private readonly router = inject(Router);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tamanhoMaximo = TAMANHO_MAXIMO_BUSCA;
  protected readonly texto = linkedSignal(() => this.termo());
  protected readonly termoAtual = computed(() => this.texto().trim());
  private readonly aberto = signal(false);
  private readonly digitado = new Subject<string>();

  /** Mantém as sugestões anteriores até as novas chegarem; null antes da primeira resposta. */
  protected readonly sugestoes = toSignal(
    this.digitado.pipe(
      distinctUntilChanged(),
      switchMap((termo) =>
        termo.length < TAMANHO_MINIMO_BUSCA
          ? of(null)
          : timer(ESPERA_DIGITACAO_MS).pipe(
              switchMap(() =>
                this.buscaService.buscar(this.lojaSlug(), termo, { tamanho: SUGESTOES }),
              ),
              map((resultado) => ({ termo, erro: false, ...resultado })),
              catchError(() => of({ termo, erro: true, produtos: [], total: 0 })),
            ),
      ),
    ),
    { initialValue: null },
  );
  protected readonly painelAberto = computed(
    () => this.aberto() && this.termoAtual().length >= TAMANHO_MINIMO_BUSCA,
  );
  protected readonly atualizando = computed(() => this.sugestoes()?.termo !== this.termoAtual());

  protected digitar(event: Event): void {
    this.texto.set((event.target as HTMLInputElement).value);
    this.abrir();
  }

  protected abrir(): void {
    this.aberto.set(true);
    this.digitado.next(this.termoAtual());
  }

  protected fechar(): void {
    this.aberto.set(false);
  }

  protected escapar(event: Event): void {
    if (!this.painelAberto()) return;
    event.preventDefault();
    // O foco volta ao campo antes, pois recebê-lo abre o menu.
    this.elemento.nativeElement.querySelector('input')?.focus();
    this.fechar();
  }

  /** O Safari não informa para onde o foco foi ao tocar em um link; nesse caso, segue aberto. */
  protected fecharSeFora(destino: EventTarget | null): void {
    if (destino && !this.elemento.nativeElement.contains(destino as Node)) this.fechar();
  }

  /** As setas percorrem o campo e os links do menu. */
  protected moverFoco(event: Event, passo: 1 | -1): void {
    if (!this.painelAberto()) return;
    event.preventDefault();
    const alvos = [
      ...this.elemento.nativeElement.querySelectorAll<HTMLElement>('input, .sugestoes a'),
    ];
    const atual = alvos.indexOf(event.target as HTMLElement);
    alvos[Math.max(0, Math.min(alvos.length - 1, atual + passo))]?.focus();
  }

  protected enviar(event: Event): void {
    event.preventDefault();
    if (!this.termoAtual()) return;
    this.fechar();
    void this.router.navigate(['/', this.lojaSlug(), 'busca'], {
      queryParams: { q: this.termoAtual() },
    });
  }

  protected emOferta({ precoCentavos, precoDescontoCentavos }: Produto): boolean {
    return precoDescontoCentavos !== undefined && precoDescontoCentavos < precoCentavos;
  }
}
