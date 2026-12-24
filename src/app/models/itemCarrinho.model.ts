export interface ItemCarrinho {
  produtoId: string;
  quantidade: number;
  nome: string;
  precoCentavos: number;
  imagemUrl?: string;
  /** Presente nos produtos de vestuário; cada tamanho é um item separado. */
  tamanho?: string;
  /** Unidades disponíveis na última conferência; zero impede a compra do item. */
  disponivel?: number;
}