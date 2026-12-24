import { Component, input, output } from '@angular/core';

/** Botões para subir, descer e remover um item de uma lista editável. */
@Component({
  selector: 'app-controles-ordem',
  template: `
    <button
      type="button"
      [disabled]="desabilitado() || indice() === 0"
      [attr.aria-label]="'Mover para cima: ' + rotulo()"
      (click)="mover.emit(-1)"
    >
      <i class="pi pi-arrow-up" aria-hidden="true"></i>
    </button>
    <button
      type="button"
      [disabled]="desabilitado() || indice() === total() - 1"
      [attr.aria-label]="'Mover para baixo: ' + rotulo()"
      (click)="mover.emit(1)"
    >
      <i class="pi pi-arrow-down" aria-hidden="true"></i>
    </button>
    <button
      type="button"
      [disabled]="desabilitado()"
      [attr.aria-label]="'Remover: ' + rotulo()"
      (click)="remover.emit()"
    >
      <i class="pi pi-trash" aria-hidden="true"></i>
    </button>
  `,
  styles: `
    :host {
      display: flex;
      gap: 0.35rem;
    }

    button {
      width: 40px;
      height: 40px;
      border: 1px solid #cbd5e1;
      border-radius: 0.5rem;
      background: #fff;
      color: #334155;
      cursor: pointer;
    }

    button:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }

    button:focus-visible {
      outline: 3px solid color-mix(in srgb, var(--cor-primaria, #0a58ca) 45%, white);
      outline-offset: 2px;
    }
  `,
})
export class ControlesOrdemComponent {
  readonly rotulo = input.required<string>();
  readonly indice = input.required<number>();
  readonly total = input.required<number>();
  readonly desabilitado = input(false);
  readonly mover = output<-1 | 1>();
  readonly remover = output<void>();
}
