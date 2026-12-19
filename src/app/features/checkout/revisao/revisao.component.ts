import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EnderecoService } from '../endereco/endereco.service';

@Component({
  selector: 'app-revisao-checkout',
  templateUrl: './revisao.component.html',
  styleUrls: ['./revisao.component.scss'],
  imports: [CurrencyPipe, HeaderComponent, RouterLink],
})
export class RevisaoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  private readonly enderecoService = inject(EnderecoService);

  protected readonly endereco = computed<Endereco | null>(() => {
    const id = this.enderecoService.selecionadoId();
    return this.enderecoService.enderecos().find((endereco) => endereco.id === id) ?? null;
  });
  protected readonly itens = this.carrinho.itens;
  protected readonly totalProdutos = computed(() => this.carrinho.totalExibicaoCentavos());
  protected readonly confirmacao = signal(false);
  protected readonly mensagem = signal('');

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  alterarConfirmacao(evento: Event): void {
    this.confirmacao.set((evento.target as HTMLInputElement).checked);
  }

  finalizar(): void {
    if (!this.endereco() || this.itens().length === 0 || !this.confirmacao()) return;

    this.mensagem.set(
      'A finalização ainda não está integrada; nenhum pedido foi criado.',
    );
  }
}
