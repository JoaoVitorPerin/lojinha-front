import { Component, inject } from '@angular/core';
import { TenantService } from '../../../core/tenant/tenant.service';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-lista-produtos',
  standalone: true,
  imports: [ButtonModule],
  template: `
    @if (tenant.loja(); as loja) {
      <h1>{{ loja.nome }}</h1>
      <p-button label="Adicionar ao carrinho" icon="pi pi-shopping-cart" />
    }
  `,
})
export class ListaProdutos {
  protected readonly tenant = inject(TenantService);
}