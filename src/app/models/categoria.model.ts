export const MAXIMO_CATEGORIAS_MENU = 5;

export interface Categoria {
  id: string;
  nome: string;
  slug: string;
  /** Posição no menu da loja, de 1 a 5; ausente quando a categoria não é exibida. */
  posicaoMenu?: number;
}

/** Categorias exibidas no menu, na ordem escolhida pelo lojista. */
export function categoriasDoMenu(categorias: Categoria[]): Categoria[] {
  return categorias
    .filter((categoria) => categoria.posicaoMenu !== undefined)
    .sort((a, b) => (a.posicaoMenu ?? 0) - (b.posicaoMenu ?? 0))
    .slice(0, MAXIMO_CATEGORIAS_MENU);
}
