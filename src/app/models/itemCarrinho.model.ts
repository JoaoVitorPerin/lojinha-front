export interface ItemCarrinho {
  produtoId: string;
  quantidade: number;
  nome: string;
  precoCentavos: number;
  imagemUrl?: string;
  /** Presente nos produtos de vestuário; cada tamanho é um item separado. */
  tamanho?: string;
  /** Unidades na última conferência; zero impede a compra e ausente é sem controle de estoque. */
  disponivel?: number;
}