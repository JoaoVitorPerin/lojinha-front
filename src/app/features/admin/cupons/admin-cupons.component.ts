import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { formatarPreco, lerPrecoEmCentavos } from '../produtos/preco';
import { AdminCupomService, CupomAdmin, DadosCupom } from './admin-cupom.service';

type TipoCupom = 'percentual' | 'valor' | 'sem-desconto';
type CampoCupom = 'codigo' | 'percentual' | 'valor' | 'descricao' | 'minimo' | 'limiteUsos';

function validarPreco({ value }: AbstractControl<string>): ValidationErrors | null {
  return !value.trim() || lerPrecoEmCentavos(value) !== null ? null : { precoInvalido: true };
}

/** Só o campo do tipo escolhido é exigido; os outros ficam escondidos e são ignorados. */
function validarBeneficio(formulario: AbstractControl): ValidationErrors | null {
  const { tipo, percentual, valor, descricao } = formulario.value as Record<string, string>;
  if (tipo === 'percentual') {
    return /^(?:[1-9]\d?|100)$/.test(percentual.trim()) ? null : { percentual: true };
  }
  if (tipo === 'valor') return lerPrecoEmCentavos(valor) !== null ? null : { valor: true };
  return descricao.trim() ? null : { descricao: true };
}

/** Data de hoje em Brasília, a mesma referência da validade na API. */
function hoje(): string {
  return new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-admin-cupons',
  templateUrl: './admin-cupons.component.html',
  styleUrls: ['../admin.component.scss', './admin-cupons.component.scss'],
  imports: [CurrencyPipe, ReactiveFormsModule],
})
export class AdminCuponsComponent {
  private readonly tenant = inject(TenantService);
  private readonly cupomService = inject(AdminCupomService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly cupons = signal<CupomAdmin[]>([]);
  /** Cupom aberto no formulário: 'novo' para cadastro ou null quando a lista está visível. */
  protected readonly editando = signal<CupomAdmin | 'novo' | null>(null);
  protected readonly salvando = signal(false);
  private readonly tentouSalvar = signal(false);

  protected readonly formulario = inject(FormBuilder).nonNullable.group(
    {
      codigo: ['', [Validators.required, Validators.pattern(/^\s*[a-z0-9][a-z0-9_-]{2,29}\s*$/i)]],
      tipo: ['percentual' as TipoCupom],
      percentual: [''],
      valor: [''],
      descricao: ['', [Validators.maxLength(150)]],
      minimo: ['', [validarPreco]],
      limiteUsos: ['', [Validators.pattern(/^\s*[1-9]\d{0,5}\s*$/)]],
      validoAte: [''],
      ativo: [true],
    },
    { validators: [validarBeneficio] },
  );

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;
    this.estado.set('carregando');
    this.cupomService
      .listar(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cupons) => {
          this.cupons.set(cupons);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(slug, erro, 'Não foi possível carregar os cupons.', 'Cupons');
        },
      });
  }

  protected abrirFormulario(cupom: CupomAdmin | 'novo'): void {
    const dados = cupom === 'novo' ? null : cupom;
    this.formulario.reset({
      codigo: dados?.codigo ?? '',
      tipo:
        !dados || dados.percentual ? 'percentual' : dados.valorCentavos ? 'valor' : 'sem-desconto',
      percentual: dados?.percentual?.toString() ?? '',
      valor: dados?.valorCentavos ? formatarPreco(dados.valorCentavos) : '',
      descricao: dados?.descricao ?? '',
      minimo: dados?.minimoCentavos ? formatarPreco(dados.minimoCentavos) : '',
      limiteUsos: dados?.limiteUsos?.toString() ?? '',
      validoAte: dados?.validoAte ?? '',
      ativo: dados?.ativo ?? true,
    });
    this.tentouSalvar.set(false);
    this.editando.set(cupom);
  }

  protected campoInvalido(campo: CampoCupom): boolean {
    return (
      this.tentouSalvar() &&
      (this.formulario.controls[campo].invalid || this.formulario.hasError(campo))
    );
  }

  protected salvar(): void {
    this.tentouSalvar.set(true);
    const cupom = this.editando();
    if (this.formulario.invalid || !cupom) return;

    const { codigo, tipo, percentual, valor, descricao, minimo, limiteUsos, validoAte, ativo } =
      this.formulario.getRawValue();
    this.enviar(cupom, {
      codigo: codigo.trim().toUpperCase(),
      percentual: tipo === 'percentual' ? Number(percentual) : null,
      valorCentavos: tipo === 'valor' ? lerPrecoEmCentavos(valor) : null,
      descricao: descricao.trim() || null,
      minimoCentavos: lerPrecoEmCentavos(minimo),
      limiteUsos: limiteUsos.trim() ? Number(limiteUsos) : null,
      validoAte: validoAte || null,
      ativo,
    });
  }

  protected alternarAtivo(cupom: CupomAdmin): void {
    this.enviar(cupom, {
      codigo: cupom.codigo,
      percentual: cupom.percentual ?? null,
      valorCentavos: cupom.valorCentavos ?? null,
      descricao: cupom.descricao ?? null,
      minimoCentavos: cupom.minimoCentavos ?? null,
      limiteUsos: cupom.limiteUsos ?? null,
      validoAte: cupom.validoAte ?? null,
      ativo: !cupom.ativo,
    });
  }

  protected situacao({ ativo, validoAte, limiteUsos, usos }: CupomAdmin): string {
    if (!ativo) return 'Desativado';
    if (validoAte && validoAte < hoje()) return 'Vencido';
    if (limiteUsos !== undefined && usos >= limiteUsos) return 'Esgotado';
    return 'Valendo';
  }

  protected resumoUsos({ usos, limiteUsos }: CupomAdmin): string {
    const total = usos === 1 ? '1 uso' : `${usos} usos`;
    return limiteUsos === undefined ? total : `${total} de ${limiteUsos}`;
  }

  protected data(iso: string): string {
    return iso.split('-').reverse().join('/');
  }

  private enviar(cupom: CupomAdmin | 'novo', dados: DadosCupom): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvando()) return;

    this.salvando.set(true);
    const requisicao =
      cupom === 'novo'
        ? this.cupomService.criar(slug, dados)
        : this.cupomService.atualizar(slug, cupom.id, dados);
    requisicao
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (salvo) => {
          this.cupons.update((cupons) =>
            cupom === 'novo'
              ? [salvo, ...cupons]
              : cupons.map((atual) => (atual.id === salvo.id ? salvo : atual)),
          );
          this.editando.set(null);
          this.notificacoes.sucesso(`O cupom ${salvo.codigo} foi salvo.`, 'Cupons');
        },
        error: (erro: unknown) =>
          this.sessao.tratarErro(slug, erro, 'Não foi possível salvar o cupom.', 'Cupons'),
      });
  }
}
