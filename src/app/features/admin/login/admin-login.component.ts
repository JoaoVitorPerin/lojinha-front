import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../../core/auth/admin-auth.service';
import { mensagemErroApi } from '../../../core/http/api-error';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.component.html',
  styleUrls: ['../../autenticacao/autenticacao.component.scss'],
  imports: [ReactiveFormsModule, RouterLink],
})
export class AdminLoginComponent {
  protected readonly tenant = inject(TenantService);
  private readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);
  protected readonly enviando = signal(false);
  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', [Validators.required]],
  });

  protected campoInvalido(campo: 'email' | 'senha'): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  protected entrar(): void {
    this.formulario.markAllAsTouched();
    const slug = this.tenant.slug();
    if (this.formulario.invalid || this.enviando() || !slug) return;

    const { email, senha } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.auth
      .entrar(slug, { email: email.trim(), password: senha })
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/', slug, 'admin']),
        error: (erro: unknown) =>
          this.notificacoes.erro(this.mensagemErro(erro), 'Não foi possível entrar'),
      });
  }

  private mensagemErro(erro: unknown): string {
    const status = erro instanceof HttpErrorResponse ? erro.status : null;
    if (status === 401) {
      return 'E-mail ou senha incorretos, ou esta conta não administra a loja.';
    }
    if (status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    if (status === 0) return 'Não foi possível conectar à API. Verifique se ela está disponível.';
    return mensagemErroApi(erro, 'Não foi possível entrar no painel. Tente novamente.');
  }
}
