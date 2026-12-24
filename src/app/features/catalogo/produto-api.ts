import { Produto } from '../../models/produto.model';

function textoOpcional(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() ? valor : undefined;
}

/** Valida um produto recebido da API antes de usá-lo na aplicação. */
export function produtoDaApi(valor: unknown): Produto {
  const produto = (valor ?? {}) as Record<string, unknown>;
  const { id, lojaId, nome, precoCentavos, precoDescontoCentavos, ativo } = produto;

  if (
    typeof id !== 'string' ||
    typeof lojaId !== 'string' ||
    typeof nome !== 'string' ||
    typeof precoCentavos !== 'number' ||
    !Number.isInteger(precoCentavos) ||
    typeof ativo !== 'boolean'
  ) {
    throw new Error('A API retornou um produto em um formato inválido.');
  }

  return {
    id,
    lojaId,
    categoriaId: textoOpcional(produto['categoriaId']),
    nome,
    descricao: textoOpcional(produto['descricao']),
    precoCentavos,
    precoDescontoCentavos:
      typeof precoDescontoCentavos === 'number' && Number.isInteger(precoDescontoCentavos)
        ? precoDescontoCentavos
        : undefined,
    imagemUrl: textoOpcional(produto['imagemUrl']),
    ativo,
  };
}

export function produtosDaApi(valor: unknown): Produto[] {
  if (!Array.isArray(valor)) {
    throw new Error('A API retornou a lista de produtos em um formato inválido.');
  }
  return valor.map(produtoDaApi);
}
