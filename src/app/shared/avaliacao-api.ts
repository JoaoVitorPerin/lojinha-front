import { AvaliacaoProduto, AvaliacoesDoProduto, AvaliacoesPendentes } from '../models/avaliacao.model';

export function avaliacaoInvalida(): never {
  throw new Error('A API retornou uma avaliação em um formato inválido.');
}

function ehData(valor: unknown): valor is string {
  return typeof valor === 'string' && Number.isFinite(Date.parse(valor));
}

export function avaliacaoDaApi(valor: unknown): AvaliacaoProduto {
  const { id, autor, nota, data, titulo, comentario } = (valor ?? {}) as Record<string, unknown>;
  if (
    typeof id !== 'string' ||
    !Number.isInteger(nota) ||
    Number(nota) < 1 ||
    Number(nota) > 5 ||
    !ehData(data) ||
    typeof titulo !== 'string'
  ) {
    return avaliacaoInvalida();
  }
  return {
    id,
    ...(typeof autor === 'string' && { autor }),
    nota: nota as number,
    data,
    titulo,
    ...(typeof comentario === 'string' && { comentario }),
  };
}

export function avaliacoesDoProdutoDaApi(valor: unknown): AvaliacoesDoProduto {
  const { itens, temMais, total, media } = (valor ?? {}) as Record<string, unknown>;
  if (
    !Array.isArray(itens) ||
    typeof temMais !== 'boolean' ||
    !Number.isInteger(total) ||
    (typeof media !== 'number' && media !== null)
  ) {
    return avaliacaoInvalida();
  }
  return { itens: itens.map(avaliacaoDaApi), temMais, total: total as number, media };
}

export function pendentesDaApi(valor: unknown): AvaliacoesPendentes {
  const { pendentes, avaliados } = (valor ?? {}) as Record<string, unknown>;
  if (!Array.isArray(pendentes) || !Number.isInteger(avaliados)) return avaliacaoInvalida();
  return {
    pendentes: pendentes.map((item: unknown) => {
      const { produtoId, nome, imagemUrl, pedidoNumero, compradoEm } = (item ?? {}) as Record<
        string,
        unknown
      >;
      if (
        typeof produtoId !== 'string' ||
        typeof nome !== 'string' ||
        !Number.isInteger(pedidoNumero) ||
        !ehData(compradoEm)
      ) {
        return avaliacaoInvalida();
      }
      return {
        produtoId,
        nome,
        ...(typeof imagemUrl === 'string' && { imagemUrl }),
        pedidoNumero: pedidoNumero as number,
        compradoEm,
      };
    }),
    avaliados: avaliados as number,
  };
}
