import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import {
  EMPTY,
  catchError,
  distinctUntilChanged,
  finalize,
  from,
  map,
  of,
  switchMap,
  throwError,
} from 'rxjs';
import { fromFetch } from 'rxjs/fetch';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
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

interface ViaCepResposta {
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

type ResultadoConsultaCep =
  | { tipo: 'sucesso'; cep: string; dados: ViaCepResposta }
  | { tipo: 'erro'; cep: string; erro: unknown };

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
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly enderecos = this.enderecoService.enderecos;
  protected readonly selecionadoId = this.enderecoService.selecionadoId;
  protected readonly erroPersistencia = this.enderecoService.erro;
  protected readonly carregado = this.enderecoService.carregado;
  protected readonly modalVisivel = signal(false);
  protected readonly editandoId = signal<string | null>(null);
  protected readonly cupom = signal('');
  protected readonly buscandoCep = signal(false);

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

  constructor() {
    effect(() => {
      const erro = this.erroPersistencia();
      if (erro) this.notificacoes.erro(erro, 'Endereço');
    });

    this.formulario.controls.cep.valueChanges
      .pipe(
        map((cep) => cep.replace(/\D/g, '')),
        distinctUntilChanged(),
        switchMap((cep) => {
          if (cep.length !== 8) {
            this.buscandoCep.set(false);
            return EMPTY;
          }

          this.buscandoCep.set(true);
          this.formulario.patchValue(
            { logradouro: '', complemento: '', bairro: '', cidade: '', uf: '' },
            { emitEvent: false },
          );

          return fromFetch(`https://viacep.com.br/ws/${cep}/json/`).pipe(
            switchMap((resposta) => {
              if (!resposta.ok) {
                return throwError(
                  () => new Error(`ViaCEP respondeu com status ${resposta.status}.`),
                );
              }
              return from(resposta.json() as Promise<ViaCepResposta>);
            }),
            map(
              (dados): ResultadoConsultaCep => ({
                tipo: 'sucesso',
                cep,
                dados,
              }),
            ),
            catchError(
              (erro: unknown) =>
                of<ResultadoConsultaCep>({
                  tipo: 'erro',
                  cep,
                  erro,
                }),
            ),
            finalize(() => this.buscandoCep.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((resultado: ResultadoConsultaCep) => {
        const cepAtual = this.formulario.controls.cep.value.replace(/\D/g, '');
        if (resultado.cep !== cepAtual) return;

        if (resultado.tipo === 'erro') {
          console.error('Não foi possível consultar o CEP na ViaCEP.', resultado.erro);
          this.notificacoes.erro(
            'Não foi possível consultar este CEP. Tente novamente.',
            'Consulta de CEP',
          );
          return;
        }

        if (resultado.dados.erro) {
          this.notificacoes.aviso(
            'CEP não encontrado. Confira os números e tente novamente.',
            'Consulta de CEP',
          );
          return;
        }

        this.formulario.patchValue(
          {
            logradouro: resultado.dados.logradouro ?? '',
            complemento: resultado.dados.complemento ?? '',
            bairro: resultado.dados.bairro ?? '',
            cidade: resultado.dados.localidade ?? '',
            uf: resultado.dados.uf ?? '',
          },
          { emitEvent: false },
        );
        this.notificacoes.informacao(
          'Endereço localizado. Confira os dados e informe o número.',
          'Consulta de CEP',
        );
      });
  }

  abrirNovoEndereco(): void {
    this.editandoId.set(null);
    this.formulario.reset();
    this.modalVisivel.set(true);
  }

  editarEndereco(endereco: Endereco): void {
    this.editandoId.set(endereco.id);
    this.formulario.patchValue(
      {
        cep: endereco.cep,
        identificacao: endereco.identificacao,
        logradouro: endereco.logradouro,
        numero: endereco.numero,
        complemento: endereco.complemento,
        referencia: endereco.referencia,
        bairro: endereco.bairro,
        cidade: endereco.cidade,
        uf: endereco.uf,
      },
      { emitEvent: false },
    );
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
      if (!this.erroPersistencia()) {
        this.notificacoes.erro('Não foi possível salvar o endereço. Tente novamente.', 'Endereço');
      }
      return;
    }

    this.modalVisivel.set(false);
    this.formulario.reset();
    this.notificacoes.sucesso('Endereço salvo.', 'Endereço');
  }

  selecionarEndereco(id: string): void {
    if (!this.enderecoService.selecionar(id) && !this.erroPersistencia()) {
      this.notificacoes.erro(
        'Não foi possível salvar a seleção do endereço.',
        'Endereço',
      );
    }
  }

  campoInvalido(campo: CampoEndereco): boolean {
    const controle = this.formulario.controls[campo];
    return controle.invalid && (controle.touched || controle.dirty);
  }

  atualizarCupom(evento: Event): void {
    this.cupom.set((evento.target as HTMLInputElement).value);
  }

  aplicarCupom(): void {
    if (this.cupom().trim()) {
      this.notificacoes.informacao('A validação de cupons ainda não está disponível.', 'Cupom');
    } else {
      this.notificacoes.aviso('Informe um cupom para aplicar.', 'Cupom');
    }
  }

  continuar(): void {
    const slug = this.tenant.slug();
    if (!slug || !this.selecionadoId()) return;

    void this.router.navigate(['/', slug, 'checkout', 'revisao']);
  }
}
