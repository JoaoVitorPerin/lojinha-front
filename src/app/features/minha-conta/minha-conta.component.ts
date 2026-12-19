import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TenantService } from '../../core/tenant/tenant.service';
import { HeaderComponent } from '../../shared/header/header.component';
import { NotificacaoService } from '../../shared/notificacao.service';

interface AtalhoConta {
  id: string;
  titulo: string;
  icone: string;
}

@Component({
  selector: 'app-minha-conta',
  templateUrl: './minha-conta.component.html',
  styleUrls: ['./minha-conta.component.scss'],
  imports: [HeaderComponent, RouterLink],
})
export class MinhaContaComponent {
  protected readonly tenant = inject(TenantService);
  private readonly router = inject(Router);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly atalhos: AtalhoConta[] = [
    { id: 'pedidos', titulo: 'Meus pedidos', icone: 'pi pi-shopping-bag' },
    { id: 'dados', titulo: 'Meus dados', icone: 'pi pi-user' },
    { id: 'enderecos', titulo: 'Meus endereços', icone: 'pi pi-map-marker' },
    { id: 'avaliacoes', titulo: 'Avaliações', icone: 'pi pi-star' },
  ];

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
