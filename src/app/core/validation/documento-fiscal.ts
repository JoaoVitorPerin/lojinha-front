export function normalizarDocumentoFiscal(valor: string): string {
  return valor.replace(/\D/g, '');
}

export function cpfValido(valor: string): boolean {
  const cpf = normalizarDocumentoFiscal(valor);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

  const calcularDigito = (quantidade: number): number => {
    let soma = 0;
    for (let indice = 0; indice < quantidade; indice += 1) {
      soma += Number(cpf[indice]) * (quantidade + 1 - indice);
    }

    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return Number(cpf[9]) === calcularDigito(9) && Number(cpf[10]) === calcularDigito(10);
}

export function cpfCnpjValido(valor: string): boolean {
  const documento = normalizarDocumentoFiscal(valor);
  const formatosValidos =
    /^\d{11}$/.test(valor) ||
    /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(valor) ||
    /^\d{14}$/.test(valor) ||
    /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(valor);
  if (!formatosValidos) return false;

  if (documento.length === 11) return cpfValido(documento);
  if (documento.length !== 14 || /^(\d)\1{13}$/.test(documento)) return false;

  const calcularDigito = (base: string, pesos: number[]): number => {
    const soma = [...base].reduce(
      (total, digito, indice) => total + Number(digito) * pesos[indice],
      0,
    );
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const primeiroDigito = calcularDigito(documento.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundoDigito = calcularDigito(documento.slice(0, 12) + primeiroDigito, [
    6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2,
  ]);
  return Number(documento[12]) === primeiroDigito && Number(documento[13]) === segundoDigito;
}
