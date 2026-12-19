import { Component, inject, output, signal } from '@angular/core';
import { CarrinhoService } from '../../features/carrinho/carrinho.service';
import { TenantService } from '../../core/tenant/tenant.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  imports: [],
})
export class HeaderComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly termoBusca = signal('');
  readonly buscaChange = output<string>();

  atualizarBusca(event: Event): void {
    const termo = (event.target as HTMLInputElement).value;
    this.termoBusca.set(termo);
    this.buscaChange.emit(termo);
  }

  enviarBusca(event: SubmitEvent): void {
    event.preventDefault();
    this.buscaChange.emit(this.termoBusca());
  }
}
