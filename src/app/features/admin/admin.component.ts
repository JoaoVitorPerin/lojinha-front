import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { mensagemErroApi } from '../../core/http/api-error';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja } from '../../models/loja.model';
import { NotificacaoService } from '../../shared/notificacao.service';
import { AdminLojaService } from './admin-loja.service';

type CampoLoja = 'nome' | 'whatsapp' | 'logoUrl' | 'faviconUrl';

/** Números sem o código do país (10 ou 11 dígitos) recebem o 55 do Brasil. */
function normalizarWhatsapp(valor: string): string {
  const numeros = valor.replace(/\D/g, '');
  return numeros.length === 10 || numeros.length === 11 ? `55${numeros}` : numeros;
}

function validarWhatsapp(controle: AbstractControl<string>): ValidationErrors | null {
  return /^55\d{10,11}$/.test(normalizarWhatsapp(controle.value))
    ? null
    : { whatsappInvalido: true };
}

function validarUrlImagem(controle: AbstractControl<string>): ValidationErrors | null {
  const url = controle.value.trim();
  if (!url) return null;
  return /^(?:https:\/\/[^\s\\/]|\/(?!\/))[^\s\\]*$/i.test(url) ? null : { urlInvalida: true };
}

@Component({
  selector: 'app-admin',
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.scss'],
  imports: [ReactiveFormsModule, RouterLink],
})
export class AdminComponent {
  protected readonly tenant = inject(TenantService);
  private readonly auth = inject(AdminAuthService);
  private readonly adminLoja = inject(AdminLojaService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly salvando = signal(false);
  protected readonly cores = [
    { campo: 'primaria', rotulo: 'Cor principal' },
    { campo: 'fundo', rotulo: 'Cor de fundo' },
    { campo: 'texto', rotulo: 'Cor do texto' },
  ] as const;

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    nome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    whatsapp: ['', [validarWhatsapp]],
    logoUrl: ['', [Validators.maxLength(500), validarUrlImagem]],
    faviconUrl: ['', [Validators.maxLength(500), validarUrlImagem]],
    primaria: ['#000000'],
    fundo: ['#ffffff'],
    texto: ['#000000'],
  });

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;

    this.estado.set('carregando');
    this.adminLoja
      .carregar(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (loja) => {
          this.preencher(loja);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.tratarErro(slug, erro, 'Não foi possível carregar os dados da loja.');
        },
      });
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    const slug = this.tenant.slug();
    if (this.formulario.invalid || this.salvando() || !slug) return;

    const { nome, whatsapp, logoUrl, faviconUrl, primaria, fundo, texto } =
      this.formulario.getRawValue();
    this.salvando.set(true);
    this.adminLoja
      .salvar(slug, {
        nome: nome.trim(),
        whatsapp: normalizarWhatsapp(whatsapp),
        logoUrl: logoUrl.trim() || null,
        faviconUrl: faviconUrl.trim() || null,
        tema: { primaria, fundo, texto },
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (loja) => {
          this.preencher(loja);
          this.notificacoes.sucesso('Os dados da loja foram atualizados.', 'Dados da loja');
        },
        error: (erro: unknown) =>
          this.tratarErro(slug, erro, 'Não foi possível salvar os dados da loja.'),
      });
  }

  protected sair(): void {
    const slug = this.tenant.slug();
    if (!slug) return;
    this.auth.encerrar(slug).subscribe(() => this.irParaLogin(slug));
  }

  protected campoInvalido(campo: CampoLoja): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  private preencher(loja: Loja): void {
    this.formulario.reset({
      nome: loja.nome,
      whatsapp: loja.whatsapp,
      logoUrl: loja.logoUrl ?? '',
      faviconUrl: loja.faviconUrl ?? '',
      ...loja.tema,
    });
  }

  private tratarErro(slug: string, erro: unknown, alternativa: string): void {
    console.error(alternativa, erro);
    const status = erro instanceof HttpErrorResponse ? erro.status : null;
    this.notificacoes.erro(
      status === 403
        ? 'Sua conta não tem mais acesso ao painel desta loja.'
        : mensagemErroApi(erro, alternativa),
      'Dados da loja',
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
