import { Endereco } from '../models/endereco.model';
import { ItemPedido, PaginaPedidos, Pedido, StatusPedido, ehStatusPedido } from '../models/pedido.model';

export interface FiltroPedidos {
  status?: StatusPedido;
  /** Data ISO a partir da qual os pedidos aparecem. */
  desde?: string;
  busca?: string;
  /** Número do último pedido já exibido, para trazer os anteriores. */
  antes?: number;
  tamanho?: number;
}

/** Monta os parâmetros da API, sem os filtros vazios. */
export function parametrosPedidos({ busca, ...filtro }: FiltroPedidos): Record<string, string | number> {
  const parametros = { ...filtro, q: busca?.trim() };
  return Object.fromEntries(
    Object.entries(parametros).filter(
      (parametro): parametro is [string, string | number] => !!parametro[1],
    ),
  );
}

const CAMPOS_ENDERECO = [
  'identificacao',
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'referencia',
  'bairro',
  'cidade',
  'uf',
] as const satisfies readonly (keyof Endereco)[];

function invalido(): never {
  throw new Error('A API retornou um pedido em um formato inválido.');
}

function itemDaApi(valor: unknown): ItemPedido {
  const { produtoId, nome, tamanho, precoCentavos, quantidade, imagemUrl } = (valor ?? {}) as Record<
    string,
    unknown
  >;
  if (
    typeof nome !== 'string' ||
    !Number.isInteger(precoCentavos) ||
    !Number.isInteger(quantidade)
  ) {
    return invalido();
  }
  return {
    ...(typeof produtoId === 'string' && { produtoId }),
    nome,
    ...(typeof tamanho === 'string' && { tamanho }),
    precoCentavos: precoCentavos as number,
    quantidade: quantidade as number,
    ...(typeof imagemUrl === 'string' && { imagemUrl }),
  };
}

export function pedidoDaApi(valor: unknown): Pedido {
  const {
    id,
    numero,
    status,
    criadoEm,
    itens,
    endereco,
    totalProdutosCentavos,
    descontoCentavos,
    totalCentavos,
    cupom,
    cliente,
  } = (valor ?? {}) as Record<string, unknown>;
  const dadosEndereco = (endereco ?? {}) as Record<string, unknown>;
  const { codigo, descricao } = (cupom ?? {}) as Record<string, unknown>;
  const { nome, telefone } = (cliente ?? {}) as Record<string, unknown>;
  if (
    typeof id !== 'string' ||
    !Number.isInteger(numero) ||
    !ehStatusPedido(status) ||
    typeof criadoEm !== 'string' ||
    !Number.isFinite(Date.parse(criadoEm)) ||
    !Array.isArray(itens) ||
    !Number.isInteger(totalProdutosCentavos) ||
    !Number.isInteger(descontoCentavos) ||
    !Number.isInteger(totalCentavos) ||
    CAMPOS_ENDERECO.some((campo) => typeof dadosEndereco[campo] !== 'string')
  ) {
    return invalido();
  }
  return {
    id,
    numero: numero as number,
    status,
    criadoEm,
    itens: itens.map(itemDaApi),
    endereco: dadosEndereco as unknown as Pedido['endereco'],
    totalProdutosCentavos: totalProdutosCentavos as number,
    descontoCentavos: descontoCentavos as number,
    totalCentavos: totalCentavos as number,
    ...(typeof codigo === 'string' && {
      cupom: { codigo, ...(typeof descricao === 'string' && { descricao }) },
    }),
    ...(typeof nome === 'string' &&
      typeof telefone === 'string' && { cliente: { nome, telefone } }),
  };
}

export function paginaPedidosDaApi(valor: unknown): PaginaPedidos {
  const { itens, temMais } = (valor ?? {}) as Record<string, unknown>;
  if (!Array.isArray(itens) || typeof temMais !== 'boolean') return invalido();
  return { itens: itens.map(pedidoDaApi), temMais };
}
