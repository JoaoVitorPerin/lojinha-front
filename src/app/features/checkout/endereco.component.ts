import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { TenantService } from '../../core/tenant/tenant.service';
import { Endereco } from '../../models/endereco.model';
import { HeaderComponent } from '../../shared/header/header.component';
import { CarrinhoService } from '../carrinho/carrinho.service';
import { EnderecoService } from './endereco.service';

type CampoEndereco =
  | 'cep'
  | 'identificacao'
  | 'logradouro'
  | 'numero'
  | 'complemento'
  | 'referencia'
  | 'bairro'
  | 'cidade'
  | 'uf';

@Component({
  selector: 'app-endereco-checkout',
  templateUrl: './endereco.component.html',
  styleUrls: ['./endereco.component.scss'],
  imports: [CurrencyPipe, DialogModule, HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class EnderecoComponent {
  protected readonly tenant = inject(TenantService);
  protected readonly carrinho = inject(CarrinhoService);
  protected readonly enderecoService = inject(EnderecoService);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly enderecos = this.enderecoService.enderecos;
  protected readonly selecionadoId = this.enderecoService.selecionadoId;
  protected readonly erroPersistencia = this.enderecoService.erro;
  protected readonly carregado = this.enderecoService.carregado;
  protected readonly modalVisivel = signal(false);
  protected readonly editandoId = signal<string | null>(null);
  protected readonly mensagem = signal('');
  protected readonly cupom = signal('');
  protected readonly mensagemCupom = signal('');

  protected readonly etapas = [
    { nome: 'Carrinho', icone: 'pi pi-shopping-cart' },
    { nome: 'Endereço', icone: 'pi pi-map-marker' },
    { nome: 'Revisão', icone: 'pi pi-eye' },
    { nome: 'Concluir', icone: 'pi pi-check-circle' },
  ];

  protected readonly formulario = this.formBuilder.nonNullable.group({
    cep: ['', [Validators.required, Validators.pattern(/^\d{5}-?\d{3}$/)]],
    identificacao: ['', [Validators.required, Validators.pattern(/\S/)]],
    logradouro: ['', [Validators.required, Validators.pattern(/\S/)]],
    numero: ['', [Validators.required, Validators.pattern(/\S/)]],
    complemento: [''],
    referencia: [''],
    bairro: ['', [Validators.required, Validators.pattern(/\S/)]],
    cidade: ['', [Validators.required, Validators.pattern(/\S/)]],
    uf: ['', [Validators.required, Validators.pattern(/^[a-zA-Z]{2}$/)]],
  });

  protected readonly subtotal = computed(() => this.carrinho.totalExibicaoCentavos());

  abrirNovoEndereco(): void {
    this.editandoId.set(null);
    this.formulario.reset();
    this.modalVisivel.set(true);
  }

  editarEndereco(endereco: Endereco): void {
    this.editandoId.set(endereco.id);
    this.formulario.patchValue({
      cep: endereco.cep,
      identificacao: endereco.identificacao,
      logradouro: endereco.logradouro,
      numero: endereco.numero,
      complemento: endereco.complemento,
      referencia: endereco.referencia,
      bairro: endereco.bairro,
      cidade: endereco.cidade,
      uf: endereco.uf,
    });
    this.modalVisivel.set(true);
  }

  salvarEndereco(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) return;

    const dados = this.formulario.getRawValue();
    const endereco: Omit<Endereco, 'id'> = {
      ...dados,
      cep: dados.cep.replace(/\D/g, '').replace(/(\d{5})(\d{3})/, '$1-$2'),
      identificacao: dados.identificacao.trim(),
      logradouro: dados.logradouro.trim(),
      numero: dados.numero.trim(),
      complemento: dados.complemento.trim(),
      referencia: dados.referencia.trim(),
      bairro: dados.bairro.trim(),
      cidade: dados.cidade.trim(),
      uf: dados.uf.trim().toUpperCase(),
    };
    const id = this.editandoId();

    const salvo = id
      ? this.enderecoService.atualizar({ ...endereco, id })
      : this.enderecoService.adicionar(endereco);
    if (!salvo) {
      this.mensagem.set('Não foi possível salvar o endereço. Tente novamente.');
      return;
    }

    this.modalVisivel.set(false);
    this.formulario.reset();
    this.mensagem.set('Endereço salvo.');
  }

  selecionarEndereco(id: string): void {
    this.mensagem.set(
      this.enderecoService.selecionar(id)
        ? ''
        : 'Não foi possível salvar a seleção do endereço.',
    );
  }

  campoInvalido(campo: CampoEndereco): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  atualizarCupom(evento: Event): void {
    this.cupom.set((evento.target as HTMLInputElement).value);
  }

  aplicarCupom(): void {
    this.mensagemCupom.set(
      this.cupom().trim()
        ? 'A validação de cupons ainda não está disponível.'
        : 'Informe um cupom para aplicar.',
    );
  }

  continuar(): void {
    if (!this.selecionadoId()) {
      this.mensagem.set('Selecione ou cadastre um endereço para continuar.');
      return;
    }

    this.mensagem.set('As próximas etapas do checkout ainda não estão disponíveis.');
  }
}
