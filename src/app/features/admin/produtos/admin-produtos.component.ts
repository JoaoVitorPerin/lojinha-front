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
import { finalize, forkJoin } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { validarUrlImagem } from '../../../core/validation/url-imagem';
import { Categoria } from '../../../models/categoria.model';
import { Produto } from '../../../models/produto.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { AdminCategoriaService } from '../categorias/admin-categoria.service';
import { AdminProdutoService, DadosProduto } from './admin-produto.service';
import { formatarPreco, lerPrecoEmCentavos } from './preco';

type CampoProduto = 'nome' | 'preco' | 'precoDesconto' | 'imagemUrl';

function validarPreco(controle: AbstractControl<string>): ValidationErrors | null {
  const valor = controle.value.trim();
  return !valor || lerPrecoEmCentavos(valor) !== null ? null : { precoInvalido: true };
}

function validarDesconto(formulario: AbstractControl): ValidationErrors | null {
  const preco = lerPrecoEmCentavos(formulario.get('preco')?.value ?? '');
  const desconto = lerPrecoEmCentavos(formulario.get('precoDesconto')?.value ?? '');
  return preco !== null && desconto !== null && desconto >= preco ? { descontoMaior: true } : null;
}

@Component({
  selector: 'app-admin-produtos',
  templateUrl: './admin-produtos.component.html',
  styleUrls: ['../admin.component.scss', './admin-produtos.component.scss'],
  imports: [CurrencyPipe, ReactiveFormsModule],
})
export class AdminProdutosComponent {
  private readonly tenant = inject(TenantService);
  private readonly produtoService = inject(AdminProdutoService);
  private readonly categoriaService = inject(AdminCategoriaService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly produtos = signal<Produto[]>([]);
  protected readonly categorias = signal<Categoria[]>([]);
  /** Produto aberto no formulário: 'novo' para cadastro ou null quando a lista está visível. */
  protected readonly editando = signal<Produto | 'novo' | null>(null);
  protected readonly salvando = signal(false);

  protected readonly formulario = inject(FormBuilder).nonNullable.group(
    {
      nome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)]],
      categoriaId: [''],
      descricao: ['', [Validators.maxLength(2000)]],
      preco: ['', [Validators.required, validarPreco]],
      precoDesconto: ['', [validarPreco]],
      imagemUrl: ['', [Validators.maxLength(500), validarUrlImagem]],
      ativo: [true],
    },
    { validators: validarDesconto },
  );

  constructor() {
    afterNextRender(() => this.carregar());
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;

    this.estado.set('carregando');
    forkJoin({
      produtos: this.produtoService.listar(slug),
      categorias: this.categoriaService.listar(slug),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ produtos, categorias }) => {
          this.produtos.set(produtos);
          this.categorias.set(categorias);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.sessao.tratarErro(slug, erro, 'Não foi possível carregar os produtos.', 'Produtos');
        },
      });
  }

  protected abrirFormulario(produto: Produto | 'novo'): void {
    const dados = produto === 'novo' ? null : produto;
    this.formulario.reset({
      nome: dados?.nome ?? '',
      categoriaId: dados?.categoriaId ?? '',
      descricao: dados?.descricao ?? '',
      preco: dados ? formatarPreco(dados.precoCentavos) : '',
      precoDesconto:
        dados?.precoDescontoCentavos !== undefined
          ? formatarPreco(dados.precoDescontoCentavos)
          : '',
      imagemUrl: dados?.imagemUrl ?? '',
      ativo: dados?.ativo ?? true,
    });
    this.editando.set(produto);
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    const produto = this.editando();
    const { nome, categoriaId, descricao, preco, precoDesconto, imagemUrl, ativo } =
      this.formulario.getRawValue();
    const precoCentavos = lerPrecoEmCentavos(preco);
    if (this.formulario.invalid || precoCentavos === null || !produto) return;

    this.enviar(produto, {
      nome: nome.trim(),
      categoriaId: categoriaId || null,
      descricao: descricao.trim() || null,
      precoCentavos,
      precoDescontoCentavos: lerPrecoEmCentavos(precoDesconto),
      imagemUrl: imagemUrl.trim() || null,
      ativo,
    });
  }

  protected alternarAtivo(produto: Produto): void {
    this.enviar(produto, {
      nome: produto.nome,
      categoriaId: produto.categoriaId ?? null,
      descricao: produto.descricao ?? null,
      precoCentavos: produto.precoCentavos,
      precoDescontoCentavos: produto.precoDescontoCentavos ?? null,
      imagemUrl: produto.imagemUrl ?? null,
      ativo: !produto.ativo,
    });
  }

  protected nomeCategoria(produto: Produto): string {
    return (
      this.categorias().find(({ id }) => id === produto.categoriaId)?.nome ?? 'Sem categoria'
    );
  }

  protected campoInvalido(campo: CampoProduto): boolean {
    const controle = this.formulario.controls[campo];
    const invalido =
      controle.invalid ||
      (campo === 'precoDesconto' && this.formulario.hasError('descontoMaior'));
    return invalido && (controle.touched || controle.dirty);
  }

  private enviar(produto: Produto | 'novo', dados: DadosProduto): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvando()) return;

    this.salvando.set(true);
    const requisicao =
      produto === 'novo'
        ? this.produtoService.criar(slug, dados)
        : this.produtoService.atualizar(slug, produto.id, dados);
    requisicao
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (salvo) => {
          this.produtos.update((produtos) =>
            produto === 'novo'
              ? [salvo, ...produtos]
              : produtos.map((atual) => (atual.id === salvo.id ? salvo : atual)),
          );
          this.editando.set(null);
          this.notificacoes.sucesso(
            salvo.ativo
              ? `"${salvo.nome}" está visível na loja.`
              : `"${salvo.nome}" está oculto na loja.`,
            'Produto salvo',
          );
        },
        error: (erro: unknown) =>
          this.sessao.tratarErro(slug, erro, 'Não foi possível salvar o produto.', 'Produtos'),
      });
  }
}
