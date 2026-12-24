import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AcessoPainel } from '../master-lojas.service';

/** Mostra a senha gerada, que não pode ser consultada depois. */
@Component({
  selector: 'app-acesso-gerado',
  template: `
    <section class="cartao" role="status">
      <h2>Dados de acesso ao painel</h2>
      <p>
        Copie e envie ao responsável pela loja agora:
        <strong>a senha não será mostrada de novo.</strong>
      </p>
      @if (!acesso().contaNova) {
        <p>Este e-mail já tinha conta na loja. A senha anterior deixou de valer.</p>
      }
      <pre>{{ texto() }}</pre>
      <button class="botao-principal" type="button" (click)="copiar()">Copiar dados</button>
    </section>
  `,
  styleUrls: ['../../admin/admin.component.scss'],
  styles: `
    .cartao {
      border-color: #86efac;
      background: #f0fdf4;
    }
    p {
      margin: 0 0 0.75rem;
    }
    pre {
      margin: 0 0 1rem;
      border-radius: 0.5rem;
      padding: 0.85rem;
      background: #fff;
      font-size: 0.9rem;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `,
})
export class AcessoGeradoComponent {
  readonly lojaSlug = input.required<string>();
  readonly acesso = input.required<AcessoPainel>();
  private readonly notificacoes = inject(NotificacaoService);
  private readonly document = inject(DOCUMENT);

  protected readonly texto = computed(
    () =>
      `Painel: ${this.document.location.origin}/${this.lojaSlug()}/admin/login\n` +
      `E-mail: ${this.acesso().email}\nSenha: ${this.acesso().senha}`,
  );

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.texto());
      this.notificacoes.sucesso('Dados de acesso copiados.', 'Lojas');
    } catch (erro) {
      console.error('Não foi possível copiar os dados de acesso.', erro);
      this.notificacoes.erro('Não foi possível copiar. Selecione o texto e copie.', 'Lojas');
    }
  }
}
