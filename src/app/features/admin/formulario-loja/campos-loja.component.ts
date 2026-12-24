import { Component, DestroyRef, inject, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { ACEITA_IMAGENS, ERRO_IMAGEM_RECUSADA, imagemAceita } from '../imagem-upload';
import { FormularioLoja } from './formulario-loja';

/** Campos de identificação e aparência da loja; quem usa envolve em um <form> e salva. */
@Component({
  selector: 'app-campos-loja',
  templateUrl: './campos-loja.component.html',
  styleUrls: ['../admin.component.scss', './campos-loja.component.scss'],
  imports: [ReactiveFormsModule],
})
export class CamposLojaComponent {
  readonly formulario = input.required<FormularioLoja>();
  private readonly notificacoes = inject(NotificacaoService);
  private readonly previas: string[] = [];
  protected readonly aceitaImagens = ACEITA_IMAGENS;
  protected readonly cores = [
    { campo: 'primaria', rotulo: 'Cor principal' },
    { campo: 'fundo', rotulo: 'Cor de fundo' },
    { campo: 'texto', rotulo: 'Cor do texto' },
  ] as const;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.previas.forEach((url) => URL.revokeObjectURL(url)));
  }

  /** O arquivo só é enviado ao salvar. */
  protected escolher(campo: 'logo' | 'favicon', entrada: HTMLInputElement): void {
    const arquivo = entrada.files?.[0];
    // Permite escolher de novo um arquivo que acabou de ser removido.
    entrada.value = '';
    if (!arquivo) return;
    if (!imagemAceita(arquivo)) {
      this.notificacoes.erro(ERRO_IMAGEM_RECUSADA, 'Dados da loja');
      return;
    }

    const url = URL.createObjectURL(arquivo);
    this.previas.push(url);
    this.formulario().controls[campo].setValue({ url, arquivo });
  }

  protected remover(campo: 'logo' | 'favicon'): void {
    this.formulario().controls[campo].setValue({ url: '' });
  }

  protected campoInvalido(campo: 'nome' | 'whatsapp'): boolean {
    const controle = this.formulario().controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }
}
