import { Component, computed, inject, input, model, signal } from '@angular/core';
import {
  MAXIMO_UNIDADES_TAMANHO,
  TamanhoProduto,
  ehNomeTamanhoValido,
  ehQuantidadeTamanhoValida,
} from '../../../../models/produto.model';
import { NotificacaoService } from '../../../../shared/notificacao.service';
import { GRADES, ordenarTamanhos } from './grades';

/** Quantidade nula enquanto o lojista não a informa. */
export interface TamanhoFormulario {
  nome: string;
  quantidade: number | null;
}

export const MAXIMO_TAMANHOS = 30;

/** Os tamanhos prontos para a API, ou null se falta algum tamanho ou quantidade válida. */
export function tamanhosPreenchidos(tamanhos: TamanhoFormulario[]): TamanhoProduto[] | null {
  const prontos = tamanhos.filter((tamanho): tamanho is TamanhoProduto =>
    ehQuantidadeTamanhoValida(tamanho.quantidade),
  );
  return prontos.length && prontos.length === tamanhos.length ? prontos : null;
}

@Component({
  selector: 'app-tamanhos-produto',
  templateUrl: './tamanhos-produto.component.html',
  styleUrls: ['./tamanhos-produto.component.scss'],
})
export class TamanhosProdutoComponent {
  readonly tamanhos = model.required<TamanhoFormulario[]>();
  /** Destaca o que falta depois que o lojista tenta salvar. */
  readonly mostrarErros = input(false);
  readonly desabilitado = input(false);
  private readonly notificacoes = inject(NotificacaoService);

  protected readonly comErro = computed(
    () => this.mostrarErros() && !tamanhosPreenchidos(this.tamanhos()),
  );
  protected readonly grades = GRADES;
  protected readonly maximoUnidades = MAXIMO_UNIDADES_TAMANHO;
  private readonly gradeEscolhida = signal<string | null>(null);
  /** A escolhida pelo lojista ou a que mais combina com os tamanhos já cadastrados. */
  protected readonly grade = computed(() => {
    const escolhida = GRADES.find(({ nome }) => nome === this.gradeEscolhida());
    if (escolhida) return escolhida;
    const usados = new Set(this.tamanhos().map(({ nome }) => nome));
    const usadosNaGrade = (tamanhos: string[]) => tamanhos.filter((nome) => usados.has(nome)).length;
    return GRADES.reduce((melhor, atual) =>
      usadosNaGrade(atual.tamanhos) > usadosNaGrade(melhor.tamanhos) ? atual : melhor,
    );
  });
  protected readonly total = computed(() =>
    this.tamanhos().reduce((soma, { quantidade }) => soma + (quantidade ?? 0), 0),
  );

  protected escolherGrade(nome: string): void {
    this.gradeEscolhida.set(nome);
  }

  protected usado(nome: string): boolean {
    return this.tamanhos().some((tamanho) => tamanho.nome === nome);
  }

  protected alternar(nome: string): void {
    if (this.usado(nome)) this.remover(nome);
    else this.adicionar(nome);
  }

  protected adicionarOutro(campo: HTMLInputElement): void {
    const nome = campo.value.trim().replace(/\s+/g, ' ');
    if (!nome) return;
    if (!ehNomeTamanhoValido(nome)) {
      this.notificacoes.erro('Use até 20 letras ou números, como M, 42 ou 0-3 meses.', 'Tamanhos');
      return;
    }
    if (this.adicionar(nome)) campo.value = '';
  }

  protected remover(nome: string): void {
    this.tamanhos.update((tamanhos) => tamanhos.filter((tamanho) => tamanho.nome !== nome));
  }

  protected alterarQuantidade(nome: string, valor: string): void {
    const quantidade = valor.trim() ? Number(valor) : null;
    this.tamanhos.update((tamanhos) =>
      tamanhos.map((tamanho) => (tamanho.nome === nome ? { nome, quantidade } : tamanho)),
    );
  }

  protected quantidadeInvalida({ quantidade }: TamanhoFormulario): boolean {
    return quantidade === null ? this.mostrarErros() : !ehQuantidadeTamanhoValida(quantidade);
  }

  private adicionar(nome: string): boolean {
    const maiusculo = nome.toUpperCase();
    if (this.tamanhos().some((tamanho) => tamanho.nome.toUpperCase() === maiusculo)) {
      this.notificacoes.erro(`O tamanho ${nome} já está na lista.`, 'Tamanhos');
      return false;
    }
    if (this.tamanhos().length >= MAXIMO_TAMANHOS) {
      this.notificacoes.erro(`O produto pode ter até ${MAXIMO_TAMANHOS} tamanhos.`, 'Tamanhos');
      return false;
    }
    this.tamanhos.update((tamanhos) => ordenarTamanhos([...tamanhos, { nome, quantidade: null }]));
    return true;
  }
}
