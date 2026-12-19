import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { AvaliacaoProduto } from '../models/produto.model';

export interface AvaliacaoComprador extends AvaliacaoProduto {
  produtoId: string;
  pedidoId: string;
}

function ehAvaliacaoComprador(valor: unknown): valor is AvaliacaoComprador {
  if (!valor || typeof valor !== 'object') return false;

  const avaliacao = valor as Record<string, unknown>;
  const id = avaliacao['id'];
  const produtoId = avaliacao['produtoId'];
  const pedidoId = avaliacao['pedidoId'];
  const autor = avaliacao['autor'];
  const nota = avaliacao['nota'];
  const data = avaliacao['data'];
  const titulo = avaliacao['titulo'];
  const comentario = avaliacao['comentario'];
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    typeof produtoId === 'string' &&
    produtoId.length > 0 &&
    typeof pedidoId === 'string' &&
    pedidoId.length > 0 &&
    typeof autor === 'string' &&
    autor.trim().length > 0 &&
    typeof nota === 'number' &&
    Number.isInteger(nota) &&
    nota >= 1 &&
    nota <= 5 &&
    typeof data === 'string' &&
    Number.isFinite(Date.parse(data)) &&
    typeof titulo === 'string' &&
    titulo.trim().length > 0 &&
    titulo.length <= 100 &&
    (comentario === undefined ||
      (typeof comentario === 'string' && comentario.length <= 1000))
  );
}

@Injectable({ providedIn: 'root' })
export class AvaliacaoService {
  private readonly platformId = inject(PLATFORM_ID);

  listar(lojaSlug: string): AvaliacaoComprador[] {
    if (!isPlatformBrowser(this.platformId)) return [];

    try {
      const bruto = localStorage.getItem(`avaliacoes:${lojaSlug}`);
      if (!bruto) return [];

      const dados: unknown = JSON.parse(bruto);
      if (!Array.isArray(dados) || !dados.every(ehAvaliacaoComprador)) {
        throw new Error('Formato inválido para as avaliações salvas.');
      }

      return dados;
    } catch (erro) {
      console.error('Não foi possível carregar as avaliações salvas.', erro);
      throw new Error('Não foi possível carregar suas avaliações neste navegador.');
    }
  }

  salvar(lojaSlug: string, avaliacao: AvaliacaoComprador): void {
    if (!isPlatformBrowser(this.platformId)) {
      throw new Error('O salvamento das avaliações só está disponível no navegador.');
    }
    if (!ehAvaliacaoComprador(avaliacao)) {
      throw new Error('Confira os dados da avaliação e tente novamente.');
    }

    const avaliacoes = this.listar(lojaSlug);
    if (avaliacoes.some((salva) => salva.produtoId === avaliacao.produtoId)) {
      throw new Error('Este produto já foi avaliado.');
    }

    try {
      localStorage.setItem(
        `avaliacoes:${lojaSlug}`,
        JSON.stringify([...avaliacoes, avaliacao]),
      );
    } catch (erro) {
      console.error('Não foi possível salvar a avaliação.', erro);
      throw new Error('Não foi possível salvar sua avaliação neste navegador.');
    }
  }
}
