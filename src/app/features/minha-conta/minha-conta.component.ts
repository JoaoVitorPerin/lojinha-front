import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TenantService } from '../../core/tenant/tenant.service';
import { HeaderComponent } from '../../shared/header/header.component';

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
  protected readonly mensagem = signal('');

  protected readonly atalhos: AtalhoConta[] = [
    { id: 'pedidos', titulo: 'Meus pedidos', icone: 'pi pi-shopping-bag' },
    { id: 'dados', titulo: 'Meus dados', icone: 'pi pi-user' },
    { id: 'enderecos', titulo: 'Meus endereços', icone: 'pi pi-map-marker' },
    { id: 'avaliacoes', titulo: 'Avaliações', icone: 'pi pi-star' },
  ];

  abrirAtalho(atalho: AtalhoConta): void {
    this.mensagem.set(
      atalho.id === 'pedidos'
        ? 'Você ainda não realizou pedidos nesta loja.'
        : `A seção "${atalho.titulo}" estará disponível em breve.`,
    );
  }

  abrirMeusPedidos(): void {
    this.mensagem.set('Você ainda não realizou pedidos nesta loja.');
  }

  editarDados(): void {
    this.mensagem.set('A edição dos dados da conta estará disponível em breve.');
  }
}
