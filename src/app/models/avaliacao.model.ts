export interface AvaliacaoProduto {
  id: string;
  /** Primeiro nome; ausente quando o cliente preferiu não se identificar. */
  autor?: string;
  nota: number;
  data: string;
  titulo: string;
  comentario?: string;
}

export interface PaginaAvaliacoes {
  itens: AvaliacaoProduto[];
  temMais: boolean;
}

/** Total e média consideram todas as avaliações visíveis do produto, não só as da página. */
export interface AvaliacoesDoProduto extends PaginaAvaliacoes {
  total: number;
  media: number | null;
}

/** Produto que o cliente recebeu e ainda não avaliou. */
export interface ProdutoAvaliavel {
  produtoId: string;
  nome: string;
  imagemUrl?: string;
  pedidoNumero: number;
  compradoEm: string;
}

export interface AvaliacoesPendentes {
  pendentes: ProdutoAvaliavel[];
  /** Quantos produtos o cliente já avaliou nesta loja. */
  avaliados: number;
}

export interface NovaAvaliacao {
  produtoId: string;
  nota: number;
  titulo: string;
  comentario?: string;
  anonimo: boolean;
}

export const AUTOR_ANONIMO = 'Cliente anônimo';
