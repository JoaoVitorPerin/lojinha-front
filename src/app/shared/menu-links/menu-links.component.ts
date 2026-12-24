import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface ItemMenuLink {
  id: string;
  rotulo: string;
  /** Comandos aceitos por `routerLink`. */
  link: string[];
}

/** Faixa horizontal de links; rola na horizontal quando não cabe na tela. */
@Component({
  selector: 'app-menu-links',
  templateUrl: './menu-links.component.html',
  styleUrls: ['./menu-links.component.scss'],
  imports: [RouterLink, RouterLinkActive],
})
export class MenuLinksComponent {
  readonly itens = input.required<ItemMenuLink[]>();
  /** Nome da navegação para leitores de tela. */
  readonly rotuloAcessivel = input.required<string>();
}
