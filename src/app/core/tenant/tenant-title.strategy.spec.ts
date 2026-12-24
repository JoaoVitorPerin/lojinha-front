import { TestBed } from '@angular/core/testing';
import { RouterStateSnapshot } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { TenantTitleStrategy } from './tenant-title.strategy';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('TenantTitleStrategy', () => {
  let strategy: TenantTitleStrategy;
  let setTitle: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setTitle = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        TenantTitleStrategy,
        { provide: Title, useValue: { setTitle } },
      ],
    });
    strategy = TestBed.inject(TenantTitleStrategy);
  });

  it('combines the tenant name with the route title and applies its favicon', () => {
    const tenantRoute = {
      title: 'Início',
      data: {
        tenant: {
          nome: 'Padaria do Zé',
          faviconUrl: '/favicons/padaria-do-ze.svg',
        },
      },
      children: [],
    };
    const snapshot = {
      root: {
        title: undefined,
        data: {},
        firstChild: tenantRoute,
        children: [tenantRoute],
      },
    } as unknown as RouterStateSnapshot;

    strategy.updateTitle(snapshot);

    expect(setTitle).toHaveBeenCalledWith('Padaria do Zé - Início');
    const favicon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    expect(favicon?.getAttribute('href')).toBe('/favicons/padaria-do-ze.svg');
    expect(favicon?.type).toBe('image/svg+xml');
  });
});
