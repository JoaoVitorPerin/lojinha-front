import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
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
  protected readonly enderecoService = inject(EnderecoService);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly enderecos = this.enderecoService.enderecos;
  protected readonly selecionadoId = this.enderecoService.selecionadoId;
  protected readonly carregado = this.enderecoService.carregado;
  protected readonly enderecoParaExcluir = signal<Endereco | null>(null);

  constructor() {
    effect(() => {
      const erro = this.enderecoService.erro();
      if (erro) this.notificacoes.erro(erro, 'Endereços');
    });
  }

  selecionarEndereco(id: string): void {
    if (this.enderecoService.selecionar(id)) {
      this.notificacoes.sucesso('Endereço definido como preferencial para entrega.', 'Endereços');
    } else if (!this.enderecoService.erro()) {
      this.notificacoes.erro('Não foi possível selecionar este endereço.', 'Endereços');
    }
  }

  confirmarRemocao(endereco: Endereco): void {
    this.enderecoParaExcluir.set(endereco);
  }

  cancelarRemocao(): void {
    this.enderecoParaExcluir.set(null);
  }

  removerEndereco(): void {
    const endereco = this.enderecoParaExcluir();
    if (!endereco) return;

    if (!this.enderecoService.remover(endereco.id)) {
      if (!this.enderecoService.erro()) {
        this.notificacoes.erro('Não foi possível remover este endereço.', 'Endereços');
      }
      return;
    }

    this.enderecoParaExcluir.set(null);
    this.notificacoes.sucesso('Endereço removido.', 'Endereços');
  }
}
