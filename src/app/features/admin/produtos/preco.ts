/** Converte "1.234,56" em centavos inteiros sem usar ponto flutuante; null se for inválido. */
export function lerPrecoEmCentavos(valor: string): number | null {
  const texto = valor.replace(/R\$|\s/g, '');
  const partes =
    /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(texto) ?? /^(\d+)(?:[,.](\d{1,2}))?$/.exec(texto);
  if (!partes) return null;

  const centavos = Number(partes[1].replaceAll('.', '') + (partes[2] ?? '').padEnd(2, '0'));
  return centavos >= 1 && centavos <= 99_999_999 ? centavos : null;
}

export function formatarPreco(centavos: number): string {
  const texto = String(centavos).padStart(3, '0');
  return `${texto.slice(0, -2)},${texto.slice(-2)}`;
}
