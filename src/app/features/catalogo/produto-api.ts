import {
  ImagemProduto,
  Produto,
  TamanhoProduto,
  ehNomeTamanhoValido,
  ehQuantidadeTamanhoValida,
} from '../../models/produto.model';

function textoOpcional(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() ? valor : undefined;
}

export function imagemDaApi(valor: unknown): ImagemProduto {
  const { id, url, miniaturaUrl } = (valor ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || typeof url !== 'string' || typeof miniaturaUrl !== 'string') {
    throw new Error('A API retornou uma imagem em um formato inválido.');
  }
  return { id, url, miniaturaUrl };
}

export function tamanhosDaApi(valor: unknown): TamanhoProduto[] {
  if (!Array.isArray(valor)) {
    throw new Error('A API retornou os tamanhos em um formato inválido.');
  }
  return valor.map((item: unknown) => {
    const { nome, quantidade } = (item ?? {}) as Record<string, unknown>;
    if (!ehNomeTamanhoValido(nome) || !ehQuantidadeTamanhoValida(quantidade)) {
      throw new Error('A API retornou um tamanho em um formato inválido.');
    }
    return { nome, quantidade };
  });
}

/** Vazio quando a loja não controla o estoque do produto. */
export function estoqueDaApi(valor: unknown): { estoque?: number } {
  if (valor === null || valor === undefined) return {};
  if (!ehQuantidadeTamanhoValida(valor)) {
    throw new Error('A API retornou o estoque em um formato inválido.');
  }
  return { estoque: valor };
}

/** Valida um produto recebido da API antes de usá-lo na aplicação. */
export function produtoDaApi(valor: unknown): Produto {
  const produto = (valor ?? {}) as Record<string, unknown>;
  const { id, lojaId, nome, precoCentavos, precoDescontoCentavos, imagens, ativo, tamanhos } =
    produto;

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
    imagens: Array.isArray(imagens) && imagens.length ? imagens.map(imagemDaApi) : undefined,
    ativo,
    ...(produto['isVestuario'] === true && {
      isVestuario: true,
      ...(tamanhos !== undefined && { tamanhos: tamanhosDaApi(tamanhos) }),
    }),
    ...estoqueDaApi(produto['estoque']),
  };
}

export function produtosDaApi(valor: unknown): Produto[] {
  if (!Array.isArray(valor)) {
    throw new Error('A API retornou a lista de produtos em um formato inválido.');
  }
  return valor.map(produtoDaApi);
}
