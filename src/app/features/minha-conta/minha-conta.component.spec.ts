import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja } from '../../models/loja.model';
import { NotificacaoService } from '../../shared/notificacao.service';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { MinhaContaComponent } from './minha-conta.component';

describe('MinhaContaComponent', () => {
  let component: MinhaContaComponent;
  let fixture: ComponentFixture<MinhaContaComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const notificarInformacao = jasmine.createSpy('informacao');

  beforeEach(async () => {
    notificarInformacao.calls.reset();
    await TestBed.configureTestingModule({
      imports: [MinhaContaComponent],
      providers: [
        { provide: TenantService, useValue: { loja: signal(loja), slug: () => loja.slug } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        {
          provide: NotificacaoService,
          useValue: { informacao: notificarInformacao },
        },
        provideRouter([]),
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(MinhaContaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows the account dashboard and its shortcuts', () => {
    expect(component).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('Central Minha Conta');
    expect(fixture.nativeElement.querySelectorAll('.atalho-conta').length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('Nenhum pedido por aqui ainda');
  });

  it('shows a toast when a shortcut is not available yet', () => {
    fixture.nativeElement.querySelectorAll('.atalho-conta')[2]!.click();

    expect(notificarInformacao).toHaveBeenCalledWith(
      'A seção "Meus endereços" estará disponível em breve.',
    );
  });

  it('navigates to the profile data page from the data shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    fixture.nativeElement.querySelectorAll('.atalho-conta')[1]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'dados']);
  });

  it('navigates to the order list from the orders shortcut', () => {
    const router = TestBed.inject(Router);
    const navegar = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    fixture.nativeElement.querySelectorAll('.atalho-conta')[0]!.click();

    expect(navegar).toHaveBeenCalledWith(['/', loja.slug, 'minha-conta', 'pedidos']);
  });
});
