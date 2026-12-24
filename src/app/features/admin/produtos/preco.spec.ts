import { describe, expect, it } from 'vitest';
import { formatarPreco, lerPrecoEmCentavos } from './preco';

describe('preço em centavos', () => {
  it.each([
    ['24,90', 2490],
    ['24.9', 2490],
    ['R$ 1.234,56', 123456],
    ['1.500', 150000],
    ['19', 1900],
    ['0,29', 29],
    ['999.999,99', 99999999],
  ])('reads "%s"', (texto, centavos) => expect(lerPrecoEmCentavos(texto)).toBe(centavos));

  it.each(['', '0', '-5', '1,234', '12,345,6', 'abc', '1.000.000'])('rejects "%s"', (texto) =>
    expect(lerPrecoEmCentavos(texto)).toBeNull(),
  );

  it('formats values that can be read back', () => {
    for (const centavos of [1, 29, 100, 2490, 123456]) {
      expect(lerPrecoEmCentavos(formatarPreco(centavos))).toBe(centavos);
    }
  });
});
