export interface AvaliacaoProduto {
  id: string;
  autor: string;
  nota: number;
  data: string;
  titulo: string;
  comentario?: string;
}

export interface Produto {
  id: string;
  lojaId: string;
  categoriaId?: string;
  nome: string;
  descricao?: string;
  precoCentavos: number;
  precoDescontoCentavos?: number;
  imagemUrl?: string;
  resumoAvaliacoes?: string;
  avaliacoes?: AvaliacaoProduto[];
  ativo: boolean;
}