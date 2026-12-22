import { Component, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { EnderecoEditorComponent } from '../../checkout/endereco/endereco-editor.component';
import { EnderecoService } from '../../checkout/endereco/endereco.service';

@Component({
  selector: 'app-meus-enderecos',
  templateUrl: './meus-enderecos.component.html',
  styleUrls: ['./meus-enderecos.component.scss'],
  imports: [DialogModule, EnderecoEditorComponent, HeaderComponent, RouterLink],
})
export class MeusEnderecosComponent {
  protected readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  protected readonly enderecoService = inject(EnderecoService);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly enderecos = this.enderecoService.enderecos;
  protected readonly selecionadoId = this.enderecoService.selecionadoId;
  protected readonly carregado = this.enderecoService.carregado;
  protected readonly erro = this.enderecoService.erro;
  protected readonly enderecoParaExcluir = signal<Endereco | null>(null);
  protected readonly atualizandoPreferencial = signal(false);
  protected readonly removendo = signal(false);

  constructor() {
    effect(() => {
      const erro = this.enderecoService.erro();
      if (erro) this.notificacoes.erro(erro, 'Endereços');
      if (erro && this.enderecoService.erroStatus() === 401) {
        const slug = this.tenant.slug();
        if (slug) {
          const urlAtual = this.router.url;
          void this.router.navigate(['/', slug, 'login'], {
            queryParams: {
              returnUrl: urlAtual.startsWith(`/${slug}/`)
                ? urlAtual
                : `/${slug}/minha-conta/enderecos`,
            },
          });
        }
      }
    });
  }

  selecionarEndereco(id: string): void {
    if (this.selecionadoId() === id || this.atualizandoPreferencial()) return;

    this.atualizandoPreferencial.set(true);
    this.enderecoService
      .selecionar(id)
      .pipe(finalize(() => this.atualizandoPreferencial.set(false)))
      .subscribe({
        next: () =>
          this.notificacoes.sucesso(
            'Endereço definido como preferencial para entrega.',
            'Endereços',
          ),
        error: (erro: unknown) =>
          console.error('Falha ao definir o endereço preferencial.', erro),
      });
  }

  confirmarRemocao(endereco: Endereco): void {
    this.enderecoParaExcluir.set(endereco);
  }

  cancelarRemocao(): void {
    this.enderecoParaExcluir.set(null);
  }

  removerEndereco(): void {
    const endereco = this.enderecoParaExcluir();
    if (!endereco || this.removendo()) return;

    this.removendo.set(true);
    this.enderecoService
      .remover(endereco.id)
      .pipe(finalize(() => this.removendo.set(false)))
      .subscribe({
        next: () => {
          this.enderecoParaExcluir.set(null);
          this.notificacoes.sucesso('Endereço removido.', 'Endereços');
        },
        error: (erro: unknown) => console.error('Falha ao remover endereço.', erro),
      });
  }
}
