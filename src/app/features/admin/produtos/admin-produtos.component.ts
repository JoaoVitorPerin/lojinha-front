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
import { concat, finalize, forkJoin, switchMap, tap, toArray } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Categoria } from '../../../models/categoria.model';
import { Produto } from '../../../models/produto.model';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { ACEITA_IMAGENS, ERRO_IMAGEM_RECUSADA, imagemAceita } from '../imagem-upload';
import { AdminCategoriaService } from '../categorias/admin-categoria.service';
import { AdminProdutoService, DadosProduto } from './admin-produto.service';
import {
  TamanhoFormulario,
  TamanhosProdutoComponent,
  tamanhosPreenchidos,
} from './tamanhos/tamanhos-produto.component';
import { formatarPreco, lerPrecoEmCentavos } from './preco';

type CampoProduto = 'nome' | 'preco' | 'precoDesconto' | 'estoque';

interface ImagemFormulario {
  /** Endereço exibido na prévia; também identifica a imagem na lista. */
  previa: string;
  /** Ausente enquanto a imagem não foi enviada à API. */
  id?: string;
  arquivo?: File;
}

const MAXIMO_IMAGENS = 8;

function validarPreco(controle: AbstractControl<string>): ValidationErrors | null {
  const valor = controle.value.trim();
  return !valor || lerPrecoEmCentavos(valor) !== null ? null : { precoInvalido: true };
}

function validarDesconto(formulario: AbstractControl): ValidationErrors | null {
  const preco = lerPrecoEmCentavos(formulario.get('preco')?.value ?? '');
  const desconto = lerPrecoEmCentavos(formulario.get('precoDesconto')?.value ?? '');
  return preco !== null && desconto !== null && desconto >= preco ? { descontoMaior: true } : null;
}

/** O campo fica escondido no vestuário, então ali o seu conteúdo não pode impedir o envio. */
function validarEstoque(formulario: AbstractControl): ValidationErrors | null {
  const { isVestuario, estoque } = formulario.value as { isVestuario: boolean; estoque: string };
  return isVestuario || /^\d{0,4}$/.test(estoque.trim()) ? null : { estoqueInvalido: true };
}

@Component({
  selector: 'app-admin-produtos',
  templateUrl: './admin-produtos.component.html',
  styleUrls: ['../admin.component.scss', './admin-produtos.component.scss'],
  imports: [CurrencyPipe, ReactiveFormsModule, TamanhosProdutoComponent],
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
  /** Imagens do formulário, na ordem de exibição; a primeira é a principal. */
  protected readonly imagens = signal<ImagemFormulario[]>([]);
  /** Tamanhos do formulário; só são enviados se o produto for vestuário. */
  protected readonly tamanhos = signal<TamanhoFormulario[]>([]);
  protected readonly faltaTamanhos = signal(false);
  protected readonly maximoImagens = MAXIMO_IMAGENS;
  protected readonly tiposImagem = ACEITA_IMAGENS;

  protected readonly formulario = inject(FormBuilder).nonNullable.group(
    {
      nome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)]],
      categoriaId: [''],
      descricao: ['', [Validators.maxLength(2000)]],
      preco: ['', [Validators.required, validarPreco]],
      precoDesconto: ['', [validarPreco]],
      ativo: [true],
      isVestuario: [false],
      estoque: [''],
    },
    { validators: [validarDesconto, validarEstoque] },
  );

  constructor() {
    afterNextRender(() => this.carregar());
    this.destroyRef.onDestroy(() => this.trocarImagens([]));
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
      ativo: dados?.ativo ?? true,
      isVestuario: dados?.isVestuario ?? false,
      estoque: dados?.estoque?.toString() ?? '',
    });
    this.tamanhos.set(dados?.tamanhos ?? []);
    this.faltaTamanhos.set(false);
    this.trocarImagens(
      dados?.imagens?.map(({ id, miniaturaUrl }) => ({ id, previa: miniaturaUrl })) ?? [],
    );
    this.editando.set(produto);
  }

  protected fecharFormulario(): void {
    this.editando.set(null);
    this.trocarImagens([]);
  }

  protected adicionarImagens(campo: HTMLInputElement): void {
    const arquivos = [...(campo.files ?? [])];
    // Permite escolher de novo um arquivo que acabou de ser removido.
    campo.value = '';

    const aceitos = arquivos.filter(imagemAceita);
    if (aceitos.length < arquivos.length) {
      this.notificacoes.erro(ERRO_IMAGEM_RECUSADA, 'Imagens');
    }

    const vagas = MAXIMO_IMAGENS - this.imagens().length;
    if (aceitos.length > vagas) {
      this.notificacoes.erro(`O produto pode ter até ${MAXIMO_IMAGENS} imagens.`, 'Imagens');
    }

    const novas = aceitos
      .slice(0, vagas)
      .map((arquivo) => ({ arquivo, previa: URL.createObjectURL(arquivo) }));
    this.imagens.update((imagens) => [...imagens, ...novas]);
  }

  protected removerImagem(imagem: ImagemFormulario): void {
    this.trocarImagens(this.imagens().filter(({ previa }) => previa !== imagem.previa));
  }

  protected tornarPrincipal(imagem: ImagemFormulario): void {
    this.trocarImagens([
      imagem,
      ...this.imagens().filter(({ previa }) => previa !== imagem.previa),
    ]);
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    const produto = this.editando();
    const { nome, categoriaId, descricao, preco, precoDesconto, ativo, isVestuario, estoque } =
      this.formulario.getRawValue();
    const precoCentavos = lerPrecoEmCentavos(preco);
    const tamanhos = isVestuario ? tamanhosPreenchidos(this.tamanhos()) : [];
    this.faltaTamanhos.set(!tamanhos);
    if (!tamanhos || this.formulario.invalid || precoCentavos === null || !produto) return;

    const quantidade = isVestuario || !estoque.trim() ? null : Number(estoque);
    const estoqueAnterior = produto === 'novo' ? undefined : produto.estoque;
    this.enviar(
      produto,
      {
        nome: nome.trim(),
        categoriaId: categoriaId || null,
        descricao: descricao.trim() || null,
        precoCentavos,
        precoDescontoCentavos: lerPrecoEmCentavos(precoDesconto),
        ativo,
        isVestuario,
        tamanhos: tamanhos.map(({ nome, quantidade }) => {
          const anterior = produto !== 'novo' && produto.tamanhos?.find((t) => t.nome === nome);
          return {
            nome,
            quantidade,
            ...(anterior && { quantidadeAnterior: anterior.quantidade }),
          };
        }),
        estoque: quantidade,
        ...(quantidade !== null && estoqueAnterior !== undefined && { estoqueAnterior }),
      },
      true,
    );
  }

  protected alternarAtivo(produto: Produto): void {
    this.enviar(produto, {
      nome: produto.nome,
      categoriaId: produto.categoriaId ?? null,
      descricao: produto.descricao ?? null,
      precoCentavos: produto.precoCentavos,
      precoDescontoCentavos: produto.precoDescontoCentavos ?? null,
      ativo: !produto.ativo,
    });
  }

  protected nomeCategoria(produto: Produto): string {
    return this.categorias().find(({ id }) => id === produto.categoriaId)?.nome ?? 'Sem categoria';
  }

  protected resumoEstoque({ isVestuario, tamanhos = [], estoque }: Produto): string {
    if (!isVestuario) {
      if (estoque === undefined) return 'Sem controle de estoque';
      return estoque ? `${estoque} unidade(s)` : 'Esgotado';
    }
    const unidades = tamanhos.reduce((soma, { quantidade }) => soma + quantidade, 0);
    return `${tamanhos.map(({ nome }) => nome).join(', ')} · ${unidades ? `${unidades} unidade(s)` : 'esgotado'}`;
  }

  protected campoInvalido(campo: CampoProduto): boolean {
    const controle = this.formulario.controls[campo];
    const invalido =
      controle.invalid ||
      (campo === 'precoDesconto' && this.formulario.hasError('descontoMaior')) ||
      (campo === 'estoque' && this.formulario.hasError('estoqueInvalido'));
    return invalido && (controle.touched || controle.dirty);
  }

  /** Substitui a lista e libera a memória das prévias que saíram dela. */
  private trocarImagens(novas: ImagemFormulario[]): void {
    const mantidas = new Set(novas.map(({ previa }) => previa));
    for (const { arquivo, previa } of this.imagens()) {
      if (arquivo && !mantidas.has(previa)) URL.revokeObjectURL(previa);
    }
    this.imagens.set(novas);
  }

  /** Envia as imagens novas e guarda seus IDs, para não reenviá-las se algo falhar depois. */
  private enviarImagensPendentes(slug: string) {
    const envios = this.imagens().flatMap(({ id, arquivo, previa }) =>
      id || !arquivo
        ? []
        : [
            this.produtoService
              .enviarImagem(slug, arquivo)
              .pipe(
                tap((enviada) =>
                  this.imagens.update((imagens) =>
                    imagens.map((atual) =>
                      atual.previa === previa ? { ...atual, id: enviada.id } : atual,
                    ),
                  ),
                ),
              ),
          ],
    );
    return concat(...envios).pipe(toArray());
  }

  private enviar(produto: Produto | 'novo', dados: DadosProduto, comImagens = false): void {
    const slug = this.tenant.slug();
    if (!slug || this.salvando()) return;

    this.salvando.set(true);
    const gravar = (corpo: DadosProduto) =>
      produto === 'novo'
        ? this.produtoService.criar(slug, corpo)
        : this.produtoService.atualizar(slug, produto.id, corpo);
    const requisicao = comImagens
      ? this.enviarImagensPendentes(slug).pipe(
          switchMap(() =>
            gravar({ ...dados, imagemIds: this.imagens().flatMap(({ id }) => id ?? []) }),
          ),
        )
      : gravar(dados);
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
          this.fecharFormulario();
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
