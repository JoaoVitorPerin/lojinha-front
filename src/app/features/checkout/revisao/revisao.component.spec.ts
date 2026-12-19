import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { ItemCarrinho } from '../../../models/itemCarrinho.model';
import { Loja } from '../../../models/loja.model';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EnderecoService } from './endereco.service';
import { RevisaoComponent } from '../revisao.component';

describe('RevisaoComponent', () => {
  let fixture: ComponentFixture<RevisaoComponent>;
  const loja: Loja = {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    whatsapp: '5541999990001',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  };
  const endereco: Endereco = {
    id: 'end-1',
    identificacao: 'Casa',
    cep: '80000-000',
    logradouro: 'Rua de teste',
    numero: '10',
    complemento: '',
    referencia: '',
    bairro: 'Centro',
    cidade: 'Curitiba',
    uf: 'PR',
  };
  const itens: ItemCarrinho[] = [
    { produtoId: 'p1', nome: 'Pão francês', precoCentavos: 1890, quantidade: 2 },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RevisaoComponent],
      providers: [
        { provide: TenantService, useValue: { loja: signal(loja) } },
        {
          provide: CarrinhoService,
          useValue: {
            itens: signal(itens),
            quantidadeTotal: () => 2,
            totalExibicaoCentavos: () => 3780,
          },
        },
        {
          provide: EnderecoService,
          useValue: {
            enderecos: signal([endereco]),
            selecionadoId: signal(endereco.id),
          },
        },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RevisaoComponent);
    fixture.detectChanges();
  });

  it('shows the selected address, cart summary, and no payment or donation sections', () => {
    const texto = fixture.nativeElement.textContent;

    expect(texto).toContain(endereco.logradouro);
    expect(texto).toContain('Pão francês');
    expect(texto).toContain('Resumo do pedido');
    expect(texto).not.toContain('Forma de pagamento');
    expect(texto).not.toContain('Doação');
  });

  it('requires review confirmation and explains that order creation is not integrated', () => {
    const checkbox = fixture.nativeElement.querySelector('.confirmacao-revisao input');
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.botao-finalizar').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('nenhum pedido foi criado');
  });
});
