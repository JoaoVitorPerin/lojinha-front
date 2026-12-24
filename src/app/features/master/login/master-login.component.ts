import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { MasterAuthService } from '../../../core/auth/master-auth.service';
import { mensagemErroApi } from '../../../core/http/api-error';
import { NotificacaoService } from '../../../shared/notificacao.service';

@Component({
  selector: 'app-master-login',
  templateUrl: './master-login.component.html',
  styleUrls: ['../../autenticacao/autenticacao.component.scss'],
  imports: [ReactiveFormsModule],
})
export class MasterLoginComponent {
  private readonly auth = inject(MasterAuthService);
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
    if (this.formulario.invalid || this.enviando()) return;

    const { email, senha } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.auth
      .entrar(email.trim(), senha)
      .pipe(finalize(() => this.enviando.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/master']),
        error: (erro: unknown) =>
          this.notificacoes.erro(this.mensagemErro(erro), 'Não foi possível entrar'),
      });
  }

  private mensagemErro(erro: unknown): string {
    const status = erro instanceof HttpErrorResponse ? erro.status : null;
    if (status === 401) return 'E-mail ou senha incorretos, ou acesso bloqueado por alguns minutos.';
    if (status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
    if (status === 0) return 'Não foi possível conectar à API. Verifique se ela está disponível.';
    return mensagemErroApi(erro, 'Não foi possível entrar. Tente novamente.');
  }
}
