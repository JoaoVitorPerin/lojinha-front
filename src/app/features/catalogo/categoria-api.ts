import { Categoria } from '../../models/categoria.model';

/** Valida uma categoria recebida da API antes de usá-la na aplicação. */
export function categoriaDaApi(valor: unknown): Categoria {
  const { id, nome, slug, posicaoMenu } = (valor ?? {}) as Record<string, unknown>;
  if (typeof id !== 'string' || typeof nome !== 'string' || typeof slug !== 'string') {
    throw new Error('A API retornou uma categoria em um formato inválido.');
  }
  return {
    id,
    nome,
    slug,
    posicaoMenu: typeof posicaoMenu === 'number' ? posicaoMenu : undefined,
  };
}

export function categoriasDaApi(valor: unknown): Categoria[] {
  if (!Array.isArray(valor)) {
    throw new Error('A API retornou a lista de categorias em um formato inválido.');
  }
  return valor.map(categoriaDaApi);
}
