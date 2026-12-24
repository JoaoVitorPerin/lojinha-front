import { CurrencyPipe } from '@angular/common';
import { Component, afterNextRender, inject } from '@angular/core';
import { CupomService } from './cupom.service';

/** Campo do cupom ou, depois de aplicado, o desconto; usado no resumo de cada etapa da compra. */
@Component({
  selector: 'app-cupom',
  templateUrl: './cupom.component.html',
  styleUrls: ['./cupom.component.scss'],
  imports: [CurrencyPipe],
})
export class CupomComponent {
  protected readonly servico = inject(CupomService);

  constructor() {
    afterNextRender(() => this.servico.conferir());
  }

  protected aplicar(evento: Event, codigo: string): void {
    evento.preventDefault();
    this.servico.aplicar(codigo);
  }
}
