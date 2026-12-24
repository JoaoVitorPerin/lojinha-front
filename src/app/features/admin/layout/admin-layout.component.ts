import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AvisoPedidosService } from '../pedidos/aviso-pedidos.service';
import { SomAvisoService } from '../pedidos/som-aviso.service';

@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss'],
  // Vivem só enquanto o painel está aberto.
  providers: [AvisoPedidosService, SomAvisoService],
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
})
export class AdminLayoutComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly sessao = inject(AdminSessaoService);
  protected readonly aviso = inject(AvisoPedidosService);
  protected readonly som = inject(SomAvisoService);
}
