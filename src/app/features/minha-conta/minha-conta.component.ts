import { CurrencyPipe, DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { SessaoClienteService } from '../../core/auth/sessao-cliente.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { DESCRICAO_STATUS_PEDIDO, NOME_STATUS_PEDIDO, Pedido } from '../../models/pedido.model';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';
import { PedidoService } from '../checkout/pedido.service';
import { DadosContaService } from './dados-conta.service';

interface AtalhoConta {
  id: string;
  titulo: string;
  icone: string;
}

@Component({
  selector: 'app-minha-conta',
  templateUrl: './minha-conta.component.html',
  styleUrls: ['./minha-conta.component.scss'],
  imports: [CurrencyPipe, DatePipe, HeaderComponent, RouterLink],
})
export class MinhaContaComponent {
  protected readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly pedidoService = inject(PedidoService);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly auth = inject(AuthService);
  private readonly sessao = inject(SessaoClienteService);
  private readonly platformId = inject(PLATFORM_ID);

  protected readonly nomeStatus = NOME_STATUS_PEDIDO;
  protected readonly descricaoStatus = DESCRICAO_STATUS_PEDIDO;
  protected readonly ultimoPedido = signal<Pedido | null>(null);
  protected readonly carregandoPedido = signal(true);
  protected readonly erroPedido = signal(false);
  protected readonly nomeCliente = computed(() => {
    const slug = this.tenant.slug();
    const perfil = this.dadosContaService.perfilAtual();
    if (!slug || perfil?.lojaSlug !== slug || !perfil.dados) return null;

    return perfil.dados.nomeCompleto.trim().split(/\s+/)[0] || null;
  });

  protected readonly atalhos: AtalhoConta[] = [
    { id: 'pedidos', titulo: 'Meus pedidos', icone: 'pi pi-shopping-bag' },
    { id: 'dados', titulo: 'Meus dados', icone: 'pi pi-user' },
    { id: 'enderecos', titulo: 'Meus endereços', icone: 'pi pi-map-marker' },
    { id: 'avaliacoes', titulo: 'Avaliações', icone: 'pi pi-star' },
  ];

  constructor() {
    effect(() => {
      this.tenant.slug();
      if (isPlatformBrowser(this.platformId)) untracked(() => this.carregarPedidos());
    });
  }

  carregarPedidos(): void {
    this.carregandoPedido.set(true);
    this.erroPedido.set(false);
    const slug = this.tenant.slug();
    // Esta página também abre para visitantes, que ainda não têm pedidos.
    if (!slug || !this.auth.temSessao(slug)) {
      this.ultimoPedido.set(null);
      this.carregandoPedido.set(false);
      return;
    }

    this.pedidoService
      .listar(slug, { tamanho: 1 })
      .pipe(finalize(() => this.carregandoPedido.set(false)))
      .subscribe({
        next: ({ itens }) => this.ultimoPedido.set(itens[0] ?? null),
        error: (erro: unknown) => {
          this.ultimoPedido.set(null);
          this.erroPedido.set(true);
          this.sessao.tratarErro(
            slug,
            erro,
            'Não foi possível carregar seu último pedido.',
            'Minha conta',
            'minha-conta',
          );
        },
      });
  }

  abrirAtalho(atalho: AtalhoConta): void {
    if (atalho.id === 'pedidos') {
      this.abrirMeusPedidos();
      return;
    }
    if (atalho.id === 'dados') {
      this.editarDados();
      return;
    }
    if (atalho.id === 'enderecos') {
      this.abrirMeusEnderecos();
      return;
    }
    if (atalho.id === 'avaliacoes') {
      this.abrirAvaliacoes();
      return;
    }

    this.notificacoes.informacao(
      `A seção "${atalho.titulo}" estará disponível em breve.`,
    );
  }

  abrirMeusPedidos(): void {
    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para abrir seus pedidos.');
      return;
    }

    void this.router.navigate(['/', slug, 'minha-conta', 'pedidos']);
  }

  editarDados(): void {
    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para abrir seus dados.');
      return;
    }

    void this.router.navigate(['/', slug, 'minha-conta', 'dados']);
  }

  abrirMeusEnderecos(): void {
    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para abrir seus endereços.');
      return;
    }

    void this.router.navigate(['/', slug, 'minha-conta', 'enderecos']);
  }

  abrirAvaliacoes(): void {
    const slug = this.tenant.slug();
    if (!slug) {
      this.notificacoes.erro('Não foi possível identificar a loja para abrir suas avaliações.');
      return;
    }

    void this.router.navigate(['/', slug, 'minha-conta', 'avaliacoes']);
  }
}
