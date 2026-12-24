import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CamposLojaComponent } from '../../admin/formulario-loja/campos-loja.component';
import {
  criarFormularioLoja,
  dadosDoFormularioLoja,
} from '../../admin/formulario-loja/formulario-loja';
import { AcessoPainel, MasterLojasService } from '../master-lojas.service';
import { MasterSessaoService } from '../master-sessao.service';
import { AcessoGeradoComponent } from './acesso-gerado.component';

const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

function slugDoNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-|-$/g, '');
}

@Component({
  selector: 'app-nova-loja',
  templateUrl: './nova-loja.component.html',
  styleUrls: ['../../admin/admin.component.scss'],
  imports: [AcessoGeradoComponent, CamposLojaComponent, ReactiveFormsModule, RouterLink],
})
export class NovaLojaComponent {
  private readonly lojas = inject(MasterLojasService);
  private readonly sessao = inject(MasterSessaoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  protected readonly origem = inject(DOCUMENT).location.origin;
  protected readonly salvando = signal(false);
  protected readonly criada = signal<{ id: string; slug: string; acesso: AcessoPainel } | null>(
    null,
  );
  protected readonly formulario = this.fb.nonNullable.group({
    loja: criarFormularioLoja(this.fb),
    slug: ['', [Validators.required, Validators.pattern(SLUG_VALIDO)]],
    donoNome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    donoEmail: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });

  constructor() {
    // Sugere o endereço a partir do nome até que ele seja editado à mão.
    const { loja, slug } = this.formulario.controls;
    loja.controls.nome.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((nome) => slug.pristine && slug.setValue(slugDoNome(nome)));
  }

  protected campoInvalido(campo: 'slug' | 'donoNome' | 'donoEmail'): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid || this.salvando()) return;

    const { loja, slug, donoNome, donoEmail } = this.formulario.controls;
    this.salvando.set(true);
    this.lojas
      .criar({
        ...dadosDoFormularioLoja(loja),
        slug: slug.value,
        donoNome: donoNome.value.trim(),
        donoEmail: donoEmail.value.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (criada) => this.criada.set(criada),
        error: (erro: unknown) =>
          this.sessao.tratarErro(erro, 'Não foi possível cadastrar a loja.'),
      });
  }
}
