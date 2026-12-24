import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { AdminSessaoService } from '../admin-sessao.service';

@Component({
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss'],
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
})
export class AdminLayoutComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly sessao = inject(AdminSessaoService);
}
