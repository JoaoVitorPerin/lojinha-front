import { Component, input } from '@angular/core';
import { Beneficio } from '../../models/pagina-inicial.model';

@Component({
  selector: 'app-beneficios-loja',
  templateUrl: './beneficios-loja.component.html',
  styleUrls: ['./beneficios-loja.component.scss'],
})
export class BeneficiosLojaComponent {
  readonly beneficios = input.required<Beneficio[]>();
}
