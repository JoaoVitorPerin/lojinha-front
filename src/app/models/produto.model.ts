export interface AvaliacaoProduto {
  id: string;
  autor: string;
  nota: number;
  data: string;
  titulo: string;
  comentario?: string;
}

export interface ImagemProduto {
  id: string;
  url: string;
  miniaturaUrl: string;
}

export interface TamanhoProduto {
  nome: string;
  quantidade: number;
}

export const MAXIMO_UNIDADES_TAMANHO = 9999;

/** Mesma regra da API: até 20 letras ou números, com espaço e / . , + - entre eles. */
export function ehNomeTamanhoValido(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} /.,+-]{0,19}$/u.test(valor);
}

export function ehQuantidadeTamanhoValida(valor: unknown): valor is number {
  return Number.isInteger(valor) && Number(valor) >= 0 && Number(valor) <= MAXIMO_UNIDADES_TAMANHO;
}

export interface Produto {
  id: string;
  lojaId: string;
  categoriaId?: string;
  nome: string;
  descricao?: string;
  precoCentavos: number;
  precoDescontoCentavos?: number;
  /** Versão pequena da imagem principal, para listas e carrinho. */
  imagemUrl?: string;
  /** Todas as imagens, na ordem de exibição; ausente quando não há nenhuma enviada. */
  imagens?: ImagemProduto[];
  resumoAvaliacoes?: string;
  avaliacoes?: AvaliacaoProduto[];
  /** Vestuário é vendido por tamanho: o cliente precisa escolher um. */
  isVestuario?: boolean;
  /** Na ordem de exibição; ausente nos resultados da busca, que só trazem `isVestuario`. */
  tamanhos?: TamanhoProduto[];
  /** Quantidade do produto que não é vestuário; ausente quando a loja não controla o estoque. */
  estoque?: number;
  ativo: boolean;
}