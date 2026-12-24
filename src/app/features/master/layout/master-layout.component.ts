import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MasterSessaoService } from '../master-sessao.service';

@Component({
  selector: 'app-master-layout',
  templateUrl: './master-layout.component.html',
  styleUrls: ['../../admin/layout/admin-layout.component.scss'],
  styles: '.topo-conteudo strong a { padding: 0; color: inherit; font-size: 1rem; }',
  imports: [RouterLink, RouterOutlet],
})
export class MasterLayoutComponent {
  protected readonly sessao = inject(MasterSessaoService);
}
