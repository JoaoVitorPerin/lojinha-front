import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { mensagemErroApi } from '../../core/http/api-error';
import { ehLojaSuspensa } from '../../core/tenant/loja-suspensa';
import { NotificacaoService } from '../../shared/notificacao.service';

@Injectable({ providedIn: 'root' })
export class AdminSessaoService {
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  sair(slug: string): void {
    this.auth.encerrar(slug).subscribe(() => this.irParaLogin(slug));
  }

  /** Mostra o erro da API e volta ao login quando a sessão acabou ou o acesso foi removido. */
  tratarErro(slug: string, erro: unknown, alternativa: string, resumo: string): void {
    console.error(alternativa, erro);
    const status = erro instanceof HttpErrorResponse ? erro.status : null;
    this.notificacoes.erro(
      status === 403 && !ehLojaSuspensa(erro)
        ? 'Sua conta não tem mais acesso ao painel desta loja.'
        : mensagemErroApi(erro, alternativa),
      resumo,
    );

    if (status === 401 || status === 403) {
      this.auth.sair(slug);
      this.irParaLogin(slug);
    }
  }

  private irParaLogin(slug: string): void {
    void this.router.navigate(['/', slug, 'admin', 'login']);
  }
}
