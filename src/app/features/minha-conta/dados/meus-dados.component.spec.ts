import { PLATFORM_ID, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Loja } from '../../../models/loja.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { CarrinhoService } from '../../checkout/carrinho/carrinho.service';
import { DadosContaService } from '../dados-conta.service';
import { MeusDadosComponent } from './meus-dados.component';

describe('MeusDadosComponent', () => {
  let fixture: ComponentFixture<MeusDadosComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const chave = `dados-conta:${loja.slug}`;
  const notificarSucesso = jasmine.createSpy('sucesso');
  const notificarErro = jasmine.createSpy('erro');

  beforeEach(async () => {
    localStorage.removeItem(chave);
    notificarSucesso.calls.reset();
    notificarErro.calls.reset();
    await TestBed.configureTestingModule({
      imports: [MeusDadosComponent],
      providers: [
        {
          provide: TenantService,
          useValue: { loja: signal(loja), slug: signal(loja.slug) },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CarrinhoService, useValue: { quantidadeTotal: () => 0 } },
        {
          provide: NotificacaoService,
          useValue: { sucesso: notificarSucesso, erro: notificarErro },
        },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MeusDadosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem(chave));

  it('saves the basic profile locally and shows a success toast', () => {
    fixture.componentInstance.formulario.setValue({
      nomeCompleto: 'Pessoa de teste',
      telefone: '(41) 99999-0000',
      cpfCnpj: '',
      email: 'pessoa@example.invalid',
      receberOfertas: true,
      codigoIndicacao: 'INDICA10',
    });

    fixture.componentInstance.salvarAlteracoes();

    expect(localStorage.getItem(chave)).toContain('Pessoa de teste');
    expect(localStorage.getItem(chave)).toContain('INDICA10');
    expect(notificarSucesso).toHaveBeenCalledWith(
      'Seus dados foram salvos neste navegador.',
      'Meus dados',
    );
  });

  it('loads the profile saved for this tenant', async () => {
    TestBed.inject(DadosContaService).salvar(loja.slug, {
      nomeCompleto: 'Pessoa salva',
      telefone: '(41) 99999-0000',
      receberOfertas: false,
    });

    const novaFixture = TestBed.createComponent(MeusDadosComponent);
    novaFixture.detectChanges();
    await novaFixture.whenStable();

    expect(novaFixture.componentInstance.formulario.controls.nomeCompleto.value).toBe(
      'Pessoa salva',
    );
  });
});
