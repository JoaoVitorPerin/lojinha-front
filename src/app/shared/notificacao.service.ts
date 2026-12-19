import { Injectable, inject } from '@angular/core';
import { MessageService } from 'primeng/api';

@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private readonly mensagens = inject(MessageService);

  sucesso(detalhe: string, resumo = 'Sucesso'): void {
    this.mensagens.add({ severity: 'success', summary: resumo, detail: detalhe, life: 4000 });
  }

  informacao(detalhe: string, resumo = 'Informação'): void {
    this.mensagens.add({ severity: 'info', summary: resumo, detail: detalhe, life: 4000 });
  }

  aviso(detalhe: string, resumo = 'Atenção'): void {
    this.mensagens.add({ severity: 'warn', summary: resumo, detail: detalhe, life: 4000 });
  }

  erro(detalhe: string, resumo = 'Erro'): void {
    this.mensagens.add({ severity: 'error', summary: resumo, detail: detalhe, life: 5000 });
  }
}
