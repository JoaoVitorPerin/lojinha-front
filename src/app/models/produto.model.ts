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
  ativo: boolean;
}