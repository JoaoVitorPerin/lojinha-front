import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { BannerService } from './banner.service';

describe('BannerService', () => {
  let service: BannerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(BannerService);
  });

  it('returns only banners belonging to the requested tenant', async () => {
    const padaria = await firstValueFrom(service.listar('1'));
    const moda = await firstValueFrom(service.listar('2'));

    expect(padaria.length).toBe(3);
    expect(padaria.every((banner) => banner.lojaId === '1')).toBe(true);
    expect(moda.length).toBe(3);
    expect(moda.every((banner) => banner.lojaId === '2')).toBe(true);
  });
});
