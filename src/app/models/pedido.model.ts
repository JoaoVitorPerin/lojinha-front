import { Endereco } from './endereco.model';
import { ItemCarrinho } from './itemCarrinho.model';

export interface Pedido {
  id: string;
  lojaId: string;
  lojaSlug: string;
  lojaNome: string;
  criadoEm: string;
  status?: 'aguardando-whatsapp';
  itens: ItemCarrinho[];
  endereco: Endereco;
  totalProdutosCentavos: number;
}
