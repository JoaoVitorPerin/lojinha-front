import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';
import { DadosConta, DadosContaService } from '../minha-conta/dados-conta.service';

type ModoAutenticacao = 'login' | 'cadastro';
type CampoAutenticacao =
  | 'nomeCompleto'
  | 'telefone'
  | 'cpf'
  | 'email'
  | 'senha'
  | 'confirmarSenha';

function validarCpf(controle: AbstractControl): ValidationErrors | null {
  const cpf = typeof controle.value === 'string' ? controle.value.replace(/\D/g, '') : '';
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) {
    return { cpfInvalido: true };
  }

  const calcularDigito = (quantidade: number): number => {
    let soma = 0;
    for (let indice = 0; indice < quantidade; indice += 1) {
      soma += Number(cpf[indice]) * (quantidade + 1 - indice);
    }

    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return Number(cpf[9]) === calcularDigito(9) && Number(cpf[10]) === calcularDigito(10)
    ? null
    : { cpfInvalido: true };
}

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
  private readonly auth = inject(AuthService);
  private readonly dadosConta = inject(DadosContaService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly enviando = signal(false);
  protected readonly queryParams = this.route.snapshot.queryParams;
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
      cpf: ['', this.modo === 'cadastro' ? [Validators.required, validarCpf] : []],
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

  protected formatarCpf(): void {
    const controle = this.formulario.controls.cpf;
    const numeros = controle.value.replace(/\D/g, '').slice(0, 11);
    const formatado = numeros
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    controle.setValue(formatado, { emitEvent: false });
  }

  protected enviar(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.enviando()) return;

    if (this.cadastro()) {
      this.cadastrar();
    } else {
      this.entrar();
    }
  }

  private cadastrar(): void {
    const loja = this.tenant.loja();
    if (!loja) {
      this.notificacoes.erro('Não foi possível identificar a loja para concluir o cadastro.');
      return;
    }

    const { nomeCompleto, telefone, cpf, email, senha } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.auth
      .registrar(loja.slug, {
        name: nomeCompleto.trim(),
        cpf: cpf.replace(/\D/g, ''),
        email: email.trim(),
        phone: telefone.trim(),
        password: senha,
      })
      .subscribe({
        next: (resposta) => {
          this.enviando.set(false);

          if (resposta.emailConfirmationRequired) {
            this.notificacoes.informacao(
              'Sua conta foi criada. Confira seu e-mail para confirmar o cadastro antes de entrar.',
              'Confirme seu e-mail',
            );
            void this.router.navigate(['/', loja.slug, 'login'], {
              queryParams: this.queryParams,
            });
            return;
          }

          let usuarioAtualizado = true;
          try {
            this.dadosConta.salvar(loja.slug, {
              nomeCompleto: nomeCompleto.trim(),
              telefone: telefone.trim(),
              cpfCnpj: cpf.replace(/\D/g, ''),
              email: resposta.user.email,
              receberOfertas: false,
            });
          } catch (erro) {
            usuarioAtualizado = false;
            console.error('A conta foi criada, mas não foi possível atualizar o usuário da sessão.', erro);
          }

          if (usuarioAtualizado) {
            this.notificacoes.sucesso('Sua conta foi criada com sucesso.', 'Cadastro concluído');
          } else {
            this.notificacoes.aviso(
              'Sua conta foi criada, mas não foi possível atualizar os dados da sessão.',
              'Cadastro concluído',
            );
          }
          void this.router.navigateByUrl(this.destinoAposAutenticacao(loja.slug));
        },
        error: (erro: unknown) => {
          this.enviando.set(false);
          this.notificacoes.erro(this.mensagemErro(erro), 'Não foi possível criar a conta');
        },
      });
  }

  private entrar(): void {
    const loja = this.tenant.loja();
    if (!loja) {
      this.notificacoes.erro('Não foi possível identificar a loja para entrar na conta.');
      return;
    }

    const { email, senha } = this.formulario.getRawValue();
    this.enviando.set(true);
    this.auth.entrar(loja.slug, { email: email.trim(), password: senha }).subscribe({
      next: (resposta) => {
        this.enviando.set(false);

        if (resposta.emailConfirmationRequired) {
          this.notificacoes.informacao(
            'Confirme seu e-mail antes de entrar na conta.',
            'Confirmação pendente',
          );
          return;
        }

        const usuarioAtualizado = this.salvarPerfilAposLogin(loja.slug, resposta.user);
        if (usuarioAtualizado) {
          this.notificacoes.sucesso('Você entrou na sua conta.', 'Login concluído');
        } else {
          this.notificacoes.aviso(
            'Login concluído, mas não foi possível atualizar os dados da sessão.',
            'Login concluído',
          );
        }
        void this.router.navigateByUrl(this.destinoAposAutenticacao(loja.slug));
      },
      error: (erro: unknown) => {
        this.enviando.set(false);
        this.notificacoes.erro(this.mensagemErro(erro), 'Não foi possível entrar');
      },
    });
  }

  private salvarPerfilAposLogin(lojaSlug: string, usuario: UsuarioAutenticado): boolean {
    let dadosExistentes: DadosConta | null = null;
    try {
      dadosExistentes = this.dadosConta.carregar(lojaSlug);
    } catch (erro) {
      console.error('Não foi possível carregar os dados do usuário da sessão após o login.', erro);
    }

    try {
      this.dadosConta.salvar(lojaSlug, {
        nomeCompleto:
          usuario.name?.trim() ||
          dadosExistentes?.nomeCompleto.trim() ||
          usuario.email.split('@')[0],
        telefone: usuario.phone ?? dadosExistentes?.telefone ?? '',
        cpfCnpj: usuario.cpfCnpj ?? usuario.cpf ?? dadosExistentes?.cpfCnpj,
        email: usuario.email,
        receberOfertas: dadosExistentes?.receberOfertas ?? false,
      });
      return true;
    } catch (erro) {
      console.error('Não foi possível atualizar os dados do usuário na sessão após o login.', erro);
      return false;
    }
  }

  private destinoAposAutenticacao(lojaSlug: string): string {
    const returnUrl = this.route.snapshot.queryParamMap?.get('returnUrl');
    if (returnUrl === `/${lojaSlug}` || returnUrl?.startsWith(`/${lojaSlug}/`)) {
      return returnUrl;
    }
    return `/${lojaSlug}`;
  }

  private mensagemErro(erro: unknown): string {
    if (erro instanceof Error && !(erro instanceof HttpErrorResponse)) {
      return erro.message;
    }

    if (erro instanceof HttpErrorResponse) {
      const corpo: unknown = erro.error;
      if (corpo && typeof corpo === 'object') {
        const dados = corpo as Record<string, unknown>;
        for (const chave of ['detail', 'message', 'title']) {
          if (typeof dados[chave] === 'string' && dados[chave].trim()) {
            return dados[chave];
          }
        }
      }

      if (erro.status === 0) {
        return 'Não foi possível conectar ao serviço de contas. Verifique se a API está disponível.';
      }
    }

    return 'Não foi possível autenticar. Verifique os dados e tente novamente.';
  }
}
