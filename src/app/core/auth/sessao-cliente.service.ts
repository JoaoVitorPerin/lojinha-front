import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { NotificacaoService } from '../../shared/notificacao.service';
import { mensagemErroApi } from '../http/api-error';

@Injectable({ providedIn: 'root' })
export class SessaoClienteService {
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  /** Mostra o erro da API e, se a sessão acabou, leva ao login e depois de volta à `rota`. */
  tratarErro(slug: string, erro: unknown, alternativa: string, resumo: string, rota: string): void {
    console.error(alternativa, erro);
    this.notificacoes.erro(mensagemErroApi(erro, alternativa), resumo);
    if (erro instanceof HttpErrorResponse && erro.status === 401) {
      void this.router.navigate(['/', slug, 'login'], {
        queryParams: { returnUrl: `/${slug}/${rota}` },
      });
    }
  }
}
