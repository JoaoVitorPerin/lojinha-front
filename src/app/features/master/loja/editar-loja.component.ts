import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Loja } from '../../../models/loja.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CamposLojaComponent } from '../../admin/formulario-loja/campos-loja.component';
import {
  criarFormularioLoja,
  preencherFormularioLoja,
  salvarComImagens,
} from '../../admin/formulario-loja/formulario-loja';
import { AcessoPainel, Administrador, MasterLojasService } from '../master-lojas.service';
import { MasterSessaoService } from '../master-sessao.service';
import { AcessoGeradoComponent } from './acesso-gerado.component';

@Component({
  selector: 'app-editar-loja',
  templateUrl: './editar-loja.component.html',
  styleUrls: ['../../admin/admin.component.scss', './editar-loja.component.scss'],
  imports: [AcessoGeradoComponent, CamposLojaComponent, ReactiveFormsModule, RouterLink],
})
export class EditarLojaComponent {
  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly lojas = inject(MasterLojasService);
  private readonly sessao = inject(MasterSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly loja = signal<Loja | null>(null);
  protected readonly administradores = signal<Administrador[]>([]);
  protected readonly acesso = signal<AcessoPainel | null>(null);
  protected readonly salvando = signal(false);
  protected readonly formulario = criarFormularioLoja(this.fb);
  protected readonly novoAcesso = this.fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    this.estado.set('carregando');
    this.lojas
      .obter(this.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ loja, administradores }) => {
          this.loja.set(loja);
          this.administradores.set(administradores);
          preencherFormularioLoja(this.formulario, loja);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(erro, 'Não foi possível carregar a loja.');
        },
      });
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.salvando()) return;

    this.salvando.set(true);
    salvarComImagens(
      this.formulario,
      (arquivo) => this.lojas.enviarImagem(this.id, arquivo),
      (dados) => this.lojas.salvar(this.id, dados),
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (loja) => {
          this.loja.set(loja);
          preencherFormularioLoja(this.formulario, loja);
          this.notificacoes.sucesso('Os dados da loja foram atualizados.', 'Lojas');
        },
        error: (erro: unknown) => this.sessao.tratarErro(erro, 'Não foi possível salvar a loja.'),
      });
  }

  protected acessoInvalido(campo: 'nome' | 'email'): boolean {
    const controle = this.novoAcesso.controls[campo];
    return controle.invalid && controle.touched;
  }

  protected adicionarAcesso(): void {
    this.novoAcesso.markAllAsTouched();
    if (this.novoAcesso.invalid) return;
    const { nome, email } = this.novoAcesso.getRawValue();
    this.gerar({ nome: nome.trim(), email: email.trim() });
  }

  protected gerarNovaSenha(administrador: Administrador): void {
    if (
      window.confirm(
        `Gerar uma nova senha para ${administrador.email}? A senha atual deixa de valer.`,
      )
    ) {
      this.gerar(administrador);
    }
  }

  private gerar(dados: Administrador): void {
    if (this.salvando()) return;
    this.salvando.set(true);
    this.acesso.set(null);
    this.lojas
      .darAcesso(this.id, dados)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (acesso) => {
          this.acesso.set(acesso);
          this.novoAcesso.reset();
          this.administradores.update((atuais) =>
            atuais.some(({ email }) => email === acesso.email)
              ? atuais
              : [...atuais, { nome: dados.nome, email: acesso.email }],
          );
        },
        error: (erro: unknown) => this.sessao.tratarErro(erro, 'Não foi possível gerar o acesso.'),
      });
  }
}
