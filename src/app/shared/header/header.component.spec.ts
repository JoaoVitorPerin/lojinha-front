import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CarrinhoService } from '../../features/checkout/carrinho/carrinho.service';
import { Loja } from '../../models/loja.model';
import { TenantService } from '../../core/tenant/tenant.service';

import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  const loja: Loja = {
    id: 'loja-1',
    slug: 'loja-teste',
    nome: 'Loja de teste',
    logoUrl: '/logos/loja-teste.svg',
    whatsapp: '5500000000000',
    tema: { primaria: '#000000', fundo: '#ffffff', texto: '#000000' },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        { provide: TenantService, useValue: { loja: signal(loja) } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: signal(2) } },
        provideRouter([]),
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('emits the search term as it is typed', () => {
    let buscaEmitida = '';
    component.buscaChange.subscribe((termo) => buscaEmitida = termo);

    const campoBusca = fixture.nativeElement.querySelector('input[type="search"]');
    campoBusca.value = 'café';
    campoBusca.dispatchEvent(new Event('input'));

    expect(buscaEmitida).toBe('café');
  });

  it('links the profile control to the tenant account page', () => {
    expect(fixture.nativeElement.querySelector('.perfil')?.getAttribute('href')).toBe(
      '/loja-teste/minha-conta',
    );
  });

  it('links the store logo to the tenant storefront', () => {
    expect(fixture.nativeElement.querySelector('.marca')?.getAttribute('href')).toBe(
      '/loja-teste',
    );
  });
});
