import { afterNextRender, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { DadosContaService } from '../dados-conta.service';

type CampoDadosConta = 'nomeCompleto' | 'telefone' | 'cpfCnpj' | 'email';

@Component({
  selector: 'app-meus-dados',
  templateUrl: './meus-dados.component.html',
  styleUrls: ['./meus-dados.component.scss'],
  imports: [HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class MeusDadosComponent {
  protected readonly tenant = inject(TenantService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly formulario = this.formBuilder.nonNullable.group({
    nomeCompleto: ['', [Validators.required, Validators.pattern(/\S/)]],
    telefone: [
      '',
      [Validators.required, Validators.pattern(/^(?=(?:\D*\d){10,13}\D*$)\+?[\d\s()-]+$/)],
    ],
    cpfCnpj: [
      '',
      [
        Validators.pattern(
          /^(?:\d{11}|\d{14}|\d{3}\.\d{3}\.\d{3}-\d{2}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/,
        ),
      ],
    ],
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
        if (dados) {
          this.formulario.patchValue({
            ...dados,
            cpfCnpj: dados.cpfCnpj ?? '',
            email: dados.email ?? '',
            codigoIndicacao: dados.codigoIndicacao ?? '',
          });
        }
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
    if (this.formulario.invalid) return;

    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para salvar seus dados.');
      return;
    }

    const dados = this.formulario.getRawValue();
    try {
      this.dadosContaService.salvar(slug, {
        ...dados,
        nomeCompleto: dados.nomeCompleto.trim(),
        telefone: dados.telefone.trim(),
        cpfCnpj: dados.cpfCnpj.trim(),
        email: dados.email.trim(),
        codigoIndicacao: dados.codigoIndicacao.trim(),
      });
      this.notificacoes.sucesso('Os dados do seu perfil foram atualizados na sessão.', 'Meus dados');
    } catch (erro) {
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível salvar seus dados.',
        'Meus dados',
      );
    }
  }

  campoInvalido(campo: CampoDadosConta): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }
}
