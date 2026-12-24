import { DatePipe, isPlatformBrowser } from '@angular/common';
import { Component, PLATFORM_ID, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DialogModule } from 'primeng/dialog';
import { SessaoClienteService } from '../../../core/auth/sessao-cliente.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Pedido } from '../../../models/pedido.model';
import { AvaliacaoComprador, AvaliacaoService } from '../../../shared/avaliacao.service';
import { HeaderComponent } from '../../../shared/header/header.component';
import { NotificacaoService } from '../../../shared/notificacao.service';
import { PedidoService } from '../../checkout/pedido.service';
import { DadosContaService } from '../dados-conta.service';

interface ProdutoAvaliavel {
  produtoId: string;
  nome: string;
  imagemUrl?: string;
  pedidoId: string;
  compradoEm: string;
}

/** Só os pedidos mais recentes, enquanto as avaliações ainda não vêm da API. */
const PEDIDOS_CONSULTADOS = 50;

type OrdenacaoAvaliacoes = 'recentes' | 'antigos';

@Component({
  selector: 'app-avaliacoes',
  templateUrl: './avaliacoes.component.html',
  styleUrls: ['./avaliacoes.component.scss'],
  imports: [DatePipe, DialogModule, HeaderComponent, ReactiveFormsModule, RouterLink],
})
export class AvaliacoesComponent {
  protected readonly tenant = inject(TenantService);
  private readonly pedidoService = inject(PedidoService);
  private readonly avaliacaoService = inject(AvaliacaoService);
  private readonly dadosContaService = inject(DadosContaService);
  private readonly notificacoes = inject(NotificacaoService);
  private readonly sessao = inject(SessaoClienteService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly produtosComprados = signal<ProdutoAvaliavel[]>([]);
  protected readonly avaliacoesSalvas = signal<AvaliacaoComprador[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroCarregamento = signal(false);
  protected readonly ordenacao = signal<OrdenacaoAvaliacoes>('recentes');
  protected readonly produtoSelecionado = signal<ProdutoAvaliavel | null>(null);
  protected readonly modalVisivel = signal(false);
  protected readonly notaSelecionada = signal(0);
  protected readonly anonimo = signal(false);
  protected readonly primeiroNome = signal('Cliente');

  protected readonly formulario = this.formBuilder.nonNullable.group({
    titulo: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    comentario: ['', [Validators.maxLength(1000)]],
  });

  protected readonly produtosAvaliaveis = computed(() => {
    const idsAvaliados = new Set(this.avaliacoesSalvas().map((avaliacao) => avaliacao.produtoId));
    const produtos = this.produtosComprados().filter(
      (produto) => !idsAvaliados.has(produto.produtoId),
    );
    return produtos.sort((produtoA, produtoB) => {
      const diferenca =
        Date.parse(produtoA.compradoEm) - Date.parse(produtoB.compradoEm);
      return this.ordenacao() === 'recentes' ? -diferenca : diferenca;
    });
  });

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      if (isPlatformBrowser(this.platformId)) untracked(() => this.carregar(slug));
    });
  }

  abrirAvaliacao(produto: ProdutoAvaliavel): void {
    this.produtoSelecionado.set(produto);
    this.notaSelecionada.set(0);
    this.anonimo.set(false);
    this.formulario.reset();
    this.modalVisivel.set(true);
  }

  fecharAvaliacao(): void {
    this.modalVisivel.set(false);
    this.produtoSelecionado.set(null);
    this.formulario.reset();
    this.notaSelecionada.set(0);
  }

  selecionarNota(nota: number): void {
    if (Number.isInteger(nota) && nota >= 1 && nota <= 5) {
      this.notaSelecionada.set(nota);
    }
  }

  atualizarOrdenacao(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value;
    if (valor === 'recentes' || valor === 'antigos') this.ordenacao.set(valor);
  }

  salvarAvaliacao(): void {
    this.formulario.markAllAsTouched();
    const produto = this.produtoSelecionado();
    const slug = this.tenant.slug();
    if (this.formulario.invalid || !this.notaSelecionada() || !produto || !slug) return;

    const dados = this.formulario.getRawValue();
    const comentario = dados.comentario.trim();
    const avaliacao: AvaliacaoComprador = {
      id: this.gerarId(),
      produtoId: produto.produtoId,
      pedidoId: produto.pedidoId,
      autor: this.anonimo() ? 'Cliente anônimo' : this.primeiroNome(),
      nota: this.notaSelecionada(),
      data: new Date().toISOString(),
      titulo: dados.titulo.trim(),
      ...(comentario ? { comentario } : {}),
    };

    try {
      this.avaliacaoService.salvar(slug, avaliacao);
      this.avaliacoesSalvas.update((avaliacoes) => [...avaliacoes, avaliacao]);
      this.fecharAvaliacao();
      this.notificacoes.sucesso('Sua avaliação foi salva neste navegador.', 'Avaliação');
    } catch (erro) {
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível salvar sua avaliação.',
        'Avaliação',
      );
    }
  }

  carregarNovamente(): void {
    this.carregar(this.tenant.slug());
  }

  private carregar(slug: string | null): void {
    this.carregando.set(true);
    this.erroCarregamento.set(false);
    if (!slug) {
      this.produtosComprados.set([]);
      this.avaliacoesSalvas.set([]);
      this.carregando.set(false);
      return;
    }

    this.pedidoService
      .listar(slug, { tamanho: PEDIDOS_CONSULTADOS })
      .pipe(finalize(() => this.carregando.set(false)))
      .subscribe({
        next: ({ itens }) => {
          try {
            this.avaliacoesSalvas.set(this.avaliacaoService.listar(slug));
            this.produtosComprados.set(this.extrairProdutos(itens));
          } catch (erro) {
            this.falharCarregamento(slug, erro);
          }
        },
        error: (erro: unknown) => this.falharCarregamento(slug, erro),
      });

    try {
      const nome = this.dadosContaService.carregar(slug)?.nomeCompleto.trim();
      this.primeiroNome.set(nome?.split(/\s+/)[0] || 'Cliente');
    } catch (erro) {
      this.primeiroNome.set('Cliente');
      this.notificacoes.erro(
        erro instanceof Error ? erro.message : 'Não foi possível carregar seu nome.',
        'Avaliações',
      );
    }
  }

  private falharCarregamento(slug: string, erro: unknown): void {
    this.produtosComprados.set([]);
    this.avaliacoesSalvas.set([]);
    this.erroCarregamento.set(true);
    this.sessao.tratarErro(
      slug,
      erro,
      'Não foi possível carregar as avaliações.',
      'Avaliações',
      'minha-conta/avaliacoes',
    );
  }

  private extrairProdutos(pedidos: Pedido[]): ProdutoAvaliavel[] {
    const produtos = new Map<string, ProdutoAvaliavel>();
    for (const pedido of pedidos) {
      if (pedido.status === 'cancelado') continue;
      for (const { produtoId, ...item } of pedido.itens) {
        if (!produtoId || produtos.has(produtoId)) continue;
        produtos.set(produtoId, {
          produtoId,
          nome: item.nome,
          ...(item.imagemUrl ? { imagemUrl: item.imagemUrl } : {}),
          pedidoId: String(pedido.numero),
          compradoEm: pedido.criadoEm,
        });
      }
    }
    return [...produtos.values()];
  }

  private gerarId(): string {
    return `AV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}
