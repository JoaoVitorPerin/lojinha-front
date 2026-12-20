import { Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';
import { TenantService } from '../../core/tenant/tenant.service';

type ModoAutenticacao = 'login' | 'cadastro';
type CampoAutenticacao = 'nomeCompleto' | 'telefone' | 'email' | 'senha' | 'confirmarSenha';

@Component({
  selector: 'app-autenticacao',
  templateUrl: './autenticacao.component.html',
  styleUrls: ['./autenticacao.component.scss'],
  imports: [HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class AutenticacaoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly modo: ModoAutenticacao =
    inject(ActivatedRoute).snapshot.data['modo'] === 'cadastro' ? 'cadastro' : 'login';
  protected readonly cadastro = computed(() => this.modo === 'cadastro');
  private readonly formBuilder = inject(FormBuilder);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly formulario = this.formBuilder.nonNullable.group(
    {
      nomeCompleto: [
        '',
        this.modo === 'cadastro' ? [Validators.required, Validators.pattern(/\S/)] : [],
      ],
      telefone: [
        '',
        this.modo === 'cadastro'
          ? [Validators.required, Validators.pattern(/^(?=(?:\D*\d){10,13}\D*$)\+?[\d\s()-]+$/)]
          : [],
      ],
      email: ['', [Validators.required, Validators.email]],
      senha: ['', [Validators.required, Validators.minLength(8)]],
      confirmarSenha: ['', this.modo === 'cadastro' ? [Validators.required] : []],
    },
    {
      validators:
        this.modo === 'cadastro'
          ? (formulario) =>
              formulario.get('senha')?.value === formulario.get('confirmarSenha')?.value
                ? null
                : { senhasDiferentes: true }
          : [],
    },
  );

  protected campoInvalido(campo: CampoAutenticacao): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  protected enviar(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;

    this.notificacoes.informacao(
      'O formulário está pronto. A autenticação será ativada quando o serviço de contas estiver integrado.',
      this.cadastro() ? 'Cadastro' : 'Login',
    );
  }
}
