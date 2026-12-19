import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CarrinhoService } from '../checkout/carrinho/carrinho.service';
import { TenantService } from '../../core/tenant/tenant.service';
import { Loja } from '../../models/loja.model';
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MinhaContaComponent],
      providers: [
        { provide: TenantService, useValue: { loja: signal(loja) } },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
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

  it('announces when a shortcut is not available yet', () => {
    fixture.nativeElement.querySelectorAll('.atalho-conta')[1]!.click();
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent).toContain('Meus dados');
    expect(status.textContent).toContain('disponível em breve');
  });
});
