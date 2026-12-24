import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Loja } from '../../models/loja.model';

@Injectable()
export class TenantTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot) ?? 'Início';
    const tenant = snapshot.root.firstChild?.data['tenant'] as Loja | undefined;

    this.title.setTitle(tenant ? `${tenant.nome} - ${routeTitle}` : routeTitle);
    this.atualizarFavicon(tenant?.faviconUrl);
  }

  private atualizarFavicon(faviconUrl?: string): void {
    let favicon = this.document.querySelector<HTMLLinkElement>('link[rel~="icon"]');

    if (!favicon) {
      favicon = this.document.createElement('link');
      favicon.rel = 'icon';
      this.document.head.appendChild(favicon);
    }

    const href = faviconUrl ?? '/favicon.ico';
    favicon.href = href;
    const extensao = /\.(svg|webp)(?:$|[?#])/i.exec(href)?.[1].toLowerCase();
    favicon.type =
      extensao === 'svg' ? 'image/svg+xml' : extensao === 'webp' ? 'image/webp' : 'image/x-icon';
  }
}
