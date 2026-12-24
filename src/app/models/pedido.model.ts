import { Endereco } from './endereco.model';

export const STATUS_PEDIDO = [
  'aguardando-whatsapp',
  'confirmado',
  'entregue',
  'cancelado',
] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];

export const NOME_STATUS_PEDIDO: Record<StatusPedido, string> = {
  'aguardando-whatsapp': 'Aguardando WhatsApp',
  confirmado: 'Confirmado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

/** Explicação da situação para o cliente. */
export const DESCRICAO_STATUS_PEDIDO: Record<StatusPedido, string> = {
  'aguardando-whatsapp': 'Combine a entrega e a forma de pagamento com a loja.',
  confirmado: 'A loja confirmou o seu pedido.',
  entregue: 'O seu pedido foi entregue.',
  cancelado: 'Este pedido foi cancelado pela loja.',
};

export function ehStatusPedido(valor: unknown): valor is StatusPedido {
  return STATUS_PEDIDO.includes(valor as StatusPedido);
}

export interface ItemPedido {
  /** Ausente se o produto foi excluído da loja depois da compra. */
  produtoId?: string;
  nome: string;
  tamanho?: string;
  /** Preço no momento da compra. */
  precoCentavos: number;
  quantidade: number;
  imagemUrl?: string;
}

export interface Pedido {
  id: string;
  /** Sequencial da loja; é o número usado na conversa entre cliente e lojista. */
  numero: number;
  status: StatusPedido;
  criadoEm: string;
  itens: ItemPedido[];
  endereco: Omit<Endereco, 'id'>;
  /** Soma dos produtos, sem o desconto do cupom. */
  totalProdutosCentavos: number;
  descontoCentavos: number;
  /** O que o cliente paga pelos produtos, já com o desconto. */
  totalCentavos: number;
  /** Um cupom sem desconto traz só a descrição do benefício. */
  cupom?: { codigo: string; descricao?: string };
  /** Só no painel da loja. */
  cliente?: { nome: string; telefone: string };
}

export interface PaginaPedidos {
  itens: Pedido[];
  temMais: boolean;
}
