import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { concat, finalize, forkJoin, switchMap, tap, toArray } from 'rxjs';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Banner, Beneficio, Carrossel, PaginaInicial } from '../../../models/pagina-inicial.model';
import { Produto } from '../../../models/produto.model';
import { ControlesOrdemComponent } from '../../../shared/controles-ordem/controles-ordem.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { AdminSessaoService } from '../admin-sessao.service';
import { ACEITA_IMAGENS, ERRO_IMAGEM_RECUSADA, imagemAceita } from '../imagem-upload';
import { AdminProdutoService } from '../produtos/admin-produto.service';
import { AdminPaginaInicialService, DadosPaginaInicial } from './admin-pagina-inicial.service';
import { ICONES_BENEFICIO } from './icones-beneficio';

interface ImagemBanner {
  previa: string;
  /** Vazio enquanto a imagem não foi enviada à API. */
  id: string;
  arquivo?: File;
}

const MAXIMO_BENEFICIOS = 12;
const MAXIMO_BANNERS = 30;
const MAXIMO_CARROSSEIS = 30;
const MAXIMO_PRODUTOS = 100;

function exigirProdutos(carrossel: AbstractControl): ValidationErrors | null {
  const { tipo, produtoIds } = carrossel.value as Carrossel;
  return tipo === 'selecionados' && produtoIds.length === 0 ? { semProdutos: true } : null;
}

function trocarPosicao<T>(itens: T[], indice: number, passo: -1 | 1): T[] {
  const novos = [...itens];
  [novos[indice], novos[indice + passo]] = [novos[indice + passo], novos[indice]];
  return novos;
}

@Component({
  selector: 'app-admin-pagina-inicial',
  templateUrl: './admin-pagina-inicial.component.html',
  styleUrls: ['../admin.component.scss', './admin-pagina-inicial.component.scss'],
  imports: [ControlesOrdemComponent, ReactiveFormsModule],
})
export class AdminPaginaInicialComponent {
  private readonly tenant = inject(TenantService);
  private readonly paginaService = inject(AdminPaginaInicialService);
  private readonly produtoService = inject(AdminProdutoService);
  private readonly sessao = inject(AdminSessaoService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly icones = ICONES_BENEFICIO;
  protected readonly aceitaImagens = ACEITA_IMAGENS;
  protected readonly maximoBeneficios = MAXIMO_BENEFICIOS;
  protected readonly maximoBanners = MAXIMO_BANNERS;
  protected readonly maximoCarrosseis = MAXIMO_CARROSSEIS;
  protected readonly maximoProdutos = MAXIMO_PRODUTOS;

  protected readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  protected readonly salvando = signal(false);
  private readonly produtos = signal<Produto[]>([]);

  protected readonly formulario = this.fb.group({
    banners: this.fb.array<ReturnType<typeof this.criarBanner>>([]),
    beneficios: this.fb.array<ReturnType<typeof this.criarBeneficio>>([]),
    carrosseis: this.fb.array<ReturnType<typeof this.criarCarrossel>>([]),
  });
  protected readonly banners = this.formulario.controls.banners;
  protected readonly beneficios = this.formulario.controls.beneficios;
  protected readonly carrosseis = this.formulario.controls.carrosseis;

  constructor() {
    afterNextRender(() => this.carregar());
    this.destroyRef.onDestroy(() => this.liberarPrevias());
  }

  protected carregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;

    this.estado.set('carregando');
    forkJoin({
      pagina: this.paginaService.carregar(slug),
      produtos: this.produtoService.listar(slug),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ pagina, produtos }) => {
          this.produtos.set(produtos);
          this.preencher(pagina);
          this.estado.set('pronto');
        },
        error: (erro: unknown) => {
          this.estado.set('erro');
          this.tratarErro(slug, erro, 'Não foi possível carregar a página inicial.');
        },
      });
  }

  protected adicionarBanners(campo: HTMLInputElement): void {
    const arquivos = [...(campo.files ?? [])];
    // Permite escolher de novo um arquivo que acabou de ser removido.
    campo.value = '';

    const aceitos = arquivos.filter(imagemAceita);
    if (aceitos.length < arquivos.length) {
      this.notificacoes.erro(ERRO_IMAGEM_RECUSADA, 'Banners');
    }

    const vagas = MAXIMO_BANNERS - this.banners.length;
    if (aceitos.length > vagas) {
      this.notificacoes.erro(`A página pode ter até ${MAXIMO_BANNERS} banners.`, 'Banners');
    }

    for (const arquivo of aceitos.slice(0, vagas)) {
      this.banners.push(
        this.criarBanner('', { id: '', previa: URL.createObjectURL(arquivo), arquivo }),
      );
    }
  }

  protected removerBanner(indice: number): void {
    const { arquivo, previa } = this.banners.at(indice).controls.imagem.value;
    if (arquivo) URL.revokeObjectURL(previa);
    this.banners.removeAt(indice);
  }

  protected adicionarBeneficio(): void {
    this.beneficios.push(this.criarBeneficio({ icone: ICONES_BENEFICIO[0].classe, titulo: '' }));
  }

  protected adicionarCarrossel(): void {
    this.carrosseis.push(this.criarCarrossel({ titulo: '', tipo: 'selecionados', produtoIds: [] }));
  }

  protected mover<T extends AbstractControl>(
    lista: FormArray<T>,
    indice: number,
    passo: -1 | 1,
  ): void {
    const item = lista.at(indice) as T;
    lista.removeAt(indice);
    lista.insert(indice + passo, item);
  }

  protected produto(id: string): Produto | undefined {
    return this.produtos().find((produto) => produto.id === id);
  }

  protected produtosDisponiveis(escolhidos: string[]): Produto[] {
    return this.produtos().filter(({ id }) => !escolhidos.includes(id));
  }

  protected adicionarProduto(ids: FormControl<string[]>, campo: HTMLSelectElement): void {
    if (campo.value) ids.setValue([...ids.value, campo.value]);
    campo.value = '';
  }

  protected moverProduto(ids: FormControl<string[]>, indice: number, passo: -1 | 1): void {
    ids.setValue(trocarPosicao(ids.value, indice, passo));
  }

  protected removerProduto(ids: FormControl<string[]>, id: string): void {
    ids.setValue(ids.value.filter((atual) => atual !== id));
  }

  protected mostrarErro(controle: AbstractControl): boolean {
    return controle.invalid && controle.touched;
  }

  protected salvar(): void {
    this.formulario.markAllAsTouched();
    if (this.formulario.invalid) {
      this.notificacoes.erro('Confira os campos destacados antes de salvar.', 'Página inicial');
      return;
    }

    const slug = this.tenant.slug();
    if (!slug || this.salvando()) return;

    this.salvando.set(true);
    this.enviarImagensPendentes(slug)
      .pipe(
        switchMap(() => this.paginaService.salvar(slug, this.dados())),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (pagina) => {
          this.preencher(pagina);
          this.notificacoes.sucesso('A página inicial da loja foi atualizada.', 'Página inicial');
        },
        error: (erro: unknown) =>
          this.tratarErro(slug, erro, 'Não foi possível salvar a página inicial.'),
      });
  }

  /** Envia as imagens novas e guarda seus IDs, para não reenviá-las se algo falhar depois. */
  private enviarImagensPendentes(slug: string) {
    const envios = this.banners.controls.flatMap(({ controls: { imagem } }) => {
      const { id, arquivo } = imagem.value;
      return id || !arquivo
        ? []
        : [
            this.produtoService
              .enviarImagem(slug, arquivo)
              .pipe(tap((enviada) => imagem.setValue({ ...imagem.value, id: enviada.id }))),
          ];
    });
    return concat(...envios).pipe(toArray());
  }

  private dados(): DadosPaginaInicial {
    const { banners, beneficios, carrosseis } = this.formulario.getRawValue();
    return {
      banners: banners.map(({ titulo, imagem }) => ({
        titulo: titulo.trim(),
        imagemId: imagem.id,
      })),
      beneficios: beneficios.map(({ icone, titulo, subtitulo }) => ({
        icone,
        titulo: titulo.trim(),
        subtitulo: subtitulo.trim() || undefined,
      })),
      carrosseis: carrosseis.map(({ titulo, tipo, produtoIds }) => ({
        titulo: titulo.trim(),
        tipo,
        produtoIds: tipo === 'selecionados' ? produtoIds : [],
      })),
    };
  }

  private preencher({ banners, beneficios, carrosseis }: PaginaInicial): void {
    this.liberarPrevias();
    this.banners.clear();
    this.beneficios.clear();
    this.carrosseis.clear();
    for (const { titulo, imagemId, imagemUrl } of banners) {
      this.banners.push(this.criarBanner(titulo, { id: imagemId, previa: imagemUrl }));
    }
    for (const beneficio of beneficios) this.beneficios.push(this.criarBeneficio(beneficio));
    for (const carrossel of carrosseis) this.carrosseis.push(this.criarCarrossel(carrossel));
  }

  private criarBanner(titulo: Banner['titulo'], imagem: ImagemBanner) {
    return this.fb.group({ titulo: this.campoTitulo(titulo, 80), imagem: this.fb.control(imagem) });
  }

  private criarBeneficio({ icone, titulo, subtitulo }: Beneficio) {
    return this.fb.group({
      icone: [icone],
      titulo: this.campoTitulo(titulo, 40),
      subtitulo: [subtitulo ?? '', Validators.maxLength(80)],
    });
  }

  private criarCarrossel({ titulo, tipo, produtoIds }: Carrossel) {
    return this.fb.group(
      {
        titulo: this.campoTitulo(titulo, 60),
        tipo: [tipo],
        // Descarta produtos que não existem mais; a API os recusaria.
        produtoIds: this.fb.control(produtoIds.filter((id) => this.produto(id))),
      },
      { validators: exigirProdutos },
    );
  }

  private campoTitulo(valor: string, maximo: number): FormControl<string> {
    return this.fb.control(valor, [
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(maximo),
    ]);
  }

  /** Libera a memória das prévias de arquivos ainda não recarregados da API. */
  private liberarPrevias(): void {
    for (const { imagem } of this.banners.getRawValue()) {
      if (imagem.arquivo) URL.revokeObjectURL(imagem.previa);
    }
  }

  private tratarErro(slug: string, erro: unknown, mensagem: string): void {
    this.sessao.tratarErro(slug, erro, mensagem, 'Página inicial');
  }
}
