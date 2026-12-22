import { afterNextRender, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { mensagemErroApi } from '../../../core/http/api-error';
import { TenantService } from '../../../core/tenant/tenant.service';
import { cpfCnpjValido } from '../../../core/validation/documento-fiscal';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { DadosContaService } from '../dados-conta.service';

type CampoDadosConta = 'nomeCompleto' | 'telefone' | 'cpfCnpj' | 'email';

function validarCpfCnpj(controle: AbstractControl): ValidationErrors | null {
  const documento = typeof controle.value === 'string' ? controle.value.trim() : '';
  return !documento || cpfCnpjValido(documento) ? null : { cpfCnpjInvalido: true };
}

@Component({
  selector: 'app-meus-dados',
  templateUrl: './meus-dados.component.html',
  styleUrls: ['./meus-dados.component.scss'],
  imports: [HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class MeusDadosComponent {
  protected readonly tenant = inject(TenantService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);
  protected readonly salvando = signal(false);

  protected readonly formulario = this.formBuilder.nonNullable.group({
    nomeCompleto: ['', [Validators.required, Validators.pattern(/\S/)]],
    telefone: [
      '',
      [Validators.required, Validators.pattern(/^(?=(?:\D*\d){10,13}\D*$)\+?[\d\s()-]+$/)],
    ],
    cpfCnpj: ['', [validarCpfCnpj]],
    email: ['', [Validators.email]],
    receberOfertas: [false],
    codigoIndicacao: [''],
  });

  constructor() {
    afterNextRender(() => {
      const slug = this.tenant.slug();
      if (!slug) return;

      try {
        const dados = this.dadosContaService.carregar(slug);
        if (!dados) {
          void this.router.navigate(['/', slug, 'login'], {
            queryParams: { returnUrl: `/${slug}/minha-conta/dados` },
          });
          return;
        }
        this.formulario.patchValue({
          ...dados,
          cpfCnpj: dados.cpfCnpj ?? '',
          email: dados.email ?? '',
          codigoIndicacao: dados.codigoIndicacao ?? '',
        });
      } catch (erro) {
        this.notificacoes.erro(
          erro instanceof Error ? erro.message : 'Não foi possível carregar seus dados.',
          'Meus dados',
        );
      }
    });
  }

  salvarAlteracoes(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.salvando()) return;

    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para salvar seus dados.');
      return;
    }

    const dados = this.formulario.getRawValue();
    this.salvando.set(true);
    this.dadosContaService
      .atualizarNoServidor(slug, {
        ...dados,
        nomeCompleto: dados.nomeCompleto.trim(),
        telefone: dados.telefone.trim(),
        cpfCnpj: dados.cpfCnpj.trim(),
        email: dados.email.trim(),
        codigoIndicacao: dados.codigoIndicacao.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (perfil) => {
          this.formulario.patchValue({
            ...perfil,
            cpfCnpj: perfil.cpfCnpj ?? '',
            email: perfil.email ?? '',
            codigoIndicacao: perfil.codigoIndicacao ?? '',
          });
          this.notificacoes.sucesso('Os dados do seu perfil foram atualizados.', 'Meus dados');
        },
        error: (erro: unknown) => {
          console.error('Não foi possível atualizar o perfil na API.', erro);
          const detalhe = mensagemErroApi(
            erro,
            'Não foi possível salvar seus dados.',
            'Este CPF/CNPJ já está vinculado a outra conta.',
          );
          this.notificacoes.erro(detalhe, 'Meus dados');
          if (erro instanceof HttpErrorResponse && erro.status === 401) {
            const urlAtual = this.router.url;
            void this.router.navigate(['/', slug, 'login'], {
              queryParams: {
                returnUrl: urlAtual.startsWith(`/${slug}/`)
                  ? urlAtual
                  : `/${slug}/minha-conta/dados`,
              },
            });
          }
        },
      });
  }

  campoInvalido(campo: CampoDadosConta): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }
}
