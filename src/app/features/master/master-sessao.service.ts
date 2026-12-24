import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MasterAuthService } from '../../core/auth/master-auth.service';
import { mensagemErroApi } from '../../core/http/api-error';
import { NotificacaoService } from '../../shared/notificacao.service';

@Injectable({ providedIn: 'root' })
export class MasterSessaoService {
  private readonly auth = inject(MasterAuthService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  sair(): void {
    this.auth.encerrar().subscribe(() => this.irParaLogin());
  }

  /** Mostra o erro da API e volta ao login quando a sessão acabou. */
  tratarErro(erro: unknown, alternativa: string): void {
    console.error(alternativa, erro);
    const semSessao = erro instanceof HttpErrorResponse && [401, 403].includes(erro.status);
    this.notificacoes.erro(
      semSessao
        ? 'Sua sessão terminou. Entre novamente para continuar.'
        : mensagemErroApi(erro, alternativa),
      'Lojas',
    );
    if (semSessao) {
      this.auth.esquecer();
      this.irParaLogin();
    }
  }

  private irParaLogin(): void {
    void this.router.navigate(['/master/login']);
  }
}
