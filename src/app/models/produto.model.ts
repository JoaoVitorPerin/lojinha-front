export interface Produto {
  id: string;
  lojaId: string;
  nome: string;
  descricao?: string;
  precoCentavos: number;
  precoDescontoCentavos?: number;
  imagemUrl?: string;
  ativo: boolean;
}