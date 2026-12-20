import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { DadosConta, DadosContaService } from '../../minha-conta/dados-conta.service';
import { CarrinhoService } from './carrinho.service';

@Component({
  selector: 'app-carrinho',
  templateUrl: './carrinho.component.html',
  styleUrls: ['./carrinho.component.scss'],
  imports: [CurrencyPipe, HeaderComponent, RouterLink],
})
export class CarrinhoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  private readonly router = inject(Router);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  alterarQuantidade(item: ItemCarrinho, quantidade: number): void {
    this.carrinho.alterarQuantidade(item.produtoId, quantidade);
  }

  continuar(): void {
    const slug = this.tenant.slug();
    if (this.carrinho.quantidadeTotal() === 0 || !slug) return;

    let dadosConta: DadosConta | null;
    try {
      dadosConta = this.dadosContaService.carregar(slug);
    } catch (erro) {
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível verificar sua conta.',
        'Minha conta',
      );
      return;
    }

    if (!dadosConta?.nomeCompleto.trim()) {
      this.notificacoes.informacao(
        'Entre ou cadastre-se para continuar com a compra.',
        'Acesse sua conta',
      );
      void this.router.navigate(['/', slug, 'login'], {
        queryParams: { returnUrl: `/${slug}/checkout/endereco` },
      });
      return;
    }

    void this.router.navigate(['/', slug, 'checkout', 'endereco']);
  }
}
