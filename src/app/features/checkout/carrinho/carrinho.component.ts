import { CurrencyPipe } from '@angular/common';
import { Component, afterNextRender, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { DadosConta, DadosContaService } from '../../minha-conta/dados-conta.service';
import { CarrinhoService, quantidadeMaxima } from './carrinho.service';
import { EstoqueCarrinhoService } from './estoque-carrinho.service';
import { CupomComponent } from '../cupom/cupom.component';
import { CupomService } from '../cupom/cupom.service';

@Component({
  selector: 'app-carrinho',
  templateUrl: './carrinho.component.html',
  styleUrls: ['./carrinho.component.scss'],
  imports: [CupomComponent, CurrencyPipe, HeaderComponent, RouterLink],
})
export class CarrinhoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly cupom = inject(CupomService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly estoque = inject(EstoqueCarrinhoService);
  protected readonly quantidadeMaxima = quantidadeMaxima;

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  constructor() {
    afterNextRender(() => this.estoque.conferir());
  }

  protected descricao(item: ItemCarrinho): string {
    return item.tamanho ? `${item.nome}, tamanho ${item.tamanho}` : item.nome;
  }

  alterarQuantidade(item: ItemCarrinho, quantidade: number): void {
    this.carrinho.alterarQuantidade(item.produtoId, quantidade, item.tamanho);
  }

  continuar(): void {
    const slug = this.tenant.slug();
    if (this.carrinho.quantidadeTotal() === 0 || this.carrinho.temIndisponivel() || !slug) return;

    let dadosConta: DadosConta | null;
    let autenticado: boolean;
    try {
      dadosConta = this.dadosContaService.carregar(slug);
      autenticado = this.auth.temSessao(slug);
    } catch (erro) {
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível verificar sua conta.',
        'Minha conta',
      );
      return;
    }

    if (!autenticado && !dadosConta?.nomeCompleto.trim()) {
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
