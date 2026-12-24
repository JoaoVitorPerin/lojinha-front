import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormularioLoja } from './formulario-loja';

/** Campos de identificação e aparência da loja; quem usa envolve em um <form> e salva. */
@Component({
  selector: 'app-campos-loja',
  templateUrl: './campos-loja.component.html',
  styleUrls: ['../admin.component.scss'],
  imports: [ReactiveFormsModule],
})
export class CamposLojaComponent {
  readonly formulario = input.required<FormularioLoja>();
  protected readonly cores = [
    { campo: 'primaria', rotulo: 'Cor principal' },
    { campo: 'fundo', rotulo: 'Cor de fundo' },
    { campo: 'texto', rotulo: 'Cor do texto' },
  ] as const;

  protected campoInvalido(campo: 'nome' | 'whatsapp' | 'logoUrl' | 'faviconUrl'): boolean {
    const controle = this.formulario().controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }
}
