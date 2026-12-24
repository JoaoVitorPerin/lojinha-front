/** Sem percentual nem valor, o cupom só dá o benefício descrito, como um brinde. */
export interface Cupom {
  codigo: string;
  percentual?: number;
  valorCentavos?: number;
  descricao?: string;
  minimoCentavos?: number;
}

/** Mesma conta da API, que é quem define o desconto do pedido. */
export function descontoDoCupom({ percentual, valorCentavos }: Cupom, totalCentavos: number): number {
  return percentual
    ? Math.floor((totalCentavos * percentual) / 100)
    : Math.min(valorCentavos ?? 0, totalCentavos);
}

function inteiroPositivo(valor: unknown): valor is number {
  return Number.isInteger(valor) && Number(valor) > 0;
}

export function cupomDaApi(valor: unknown): Cupom {
  const { codigo, percentual, valorCentavos, descricao, minimoCentavos } = (valor ?? {}) as Record<
    string,
    unknown
  >;
  const numeros = [percentual, valorCentavos, minimoCentavos];
  if (
    typeof codigo !== 'string' ||
    !numeros.every((n) => n === null || n === undefined || inteiroPositivo(n)) ||
    Number(percentual ?? 0) > 100
  ) {
    throw new Error('A API retornou um cupom em um formato inválido.');
  }
  return {
    codigo,
    ...(inteiroPositivo(percentual) && { percentual }),
    ...(inteiroPositivo(valorCentavos) && { valorCentavos }),
    ...(typeof descricao === 'string' && { descricao }),
    ...(inteiroPositivo(minimoCentavos) && { minimoCentavos }),
  };
}
