import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { TenantService } from '../../core/tenant/tenant.service';
import { NotificacaoService } from '../../shared/notificacao.service';
import { AdminLojaService } from './admin-loja.service';
import { AdminSessaoService } from './admin-sessao.service';
import { CamposLojaComponent } from './formulario-loja/campos-loja.component';
import {
  criarFormularioLoja,
  dadosDoFormularioLoja,
  preencherFormularioLoja,
} from './formulario-loja/formulario-loja';

@Component({
  selector: 'app-admin',
  templateUrl: './admin.component.html',
  styleUrls: ['./admin.component.scss'],
  imports: [CamposLojaComponent, ReactiveFormsModule],
})
export class AdminComponent {
  private readonly tenant = inject(TenantService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly adminLoja = inject(AdminLojaService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly salvando = signal(false);
  protected readonly formulario = criarFormularioLoja(inject(FormBuilder));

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
          preencherFormularioLoja(this.formulario, loja);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível carregar os dados da loja.',
            'Dados da loja',
          );
        },
      });
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    const slug = this.tenant.slug();
    if (this.formulario.invalid || this.salvando() || !slug) return;

    this.salvando.set(true);
    this.adminLoja
      .salvar(slug, dadosDoFormularioLoja(this.formulario))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (loja) => {
          preencherFormularioLoja(this.formulario, loja);
          this.notificacoes.sucesso('Os dados da loja foram atualizados.', 'Dados da loja');
        },
        error: (erro: unknown) =>
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível salvar os dados da loja.',
            'Dados da loja',
          ),
      });
  }
}
