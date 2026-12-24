export interface Grade {
  nome: string;
  tamanhos: string[];
}

/**
 * Sugestões para preencher o formulário mais rápido, conforme o tipo de peça. A API guarda só os
 * tamanhos escolhidos, então mudar estas grades não altera produtos já cadastrados.
 */
export const GRADES: Grade[] = [
  { nome: 'Camisas, blusas e vestidos (P, M, G)', tamanhos: ['PP', 'P', 'M', 'G', 'GG', 'XGG'] },
  {
    nome: 'Calças, saias e shorts (numeração)',
    tamanhos: ['34', '36', '38', '40', '42', '44', '46', '48', '50', '52', '54', '56'],
  },
  {
    nome: 'Calçados',
    tamanhos: Array.from({ length: 13 }, (_, indice) => String(33 + indice)),
  },
  { nome: 'Infantil (idade)', tamanhos: ['1', '2', '3', '4', '6', '8', '10', '12', '14', '16'] },
  {
    nome: 'Bebê (meses)',
    tamanhos: ['RN', '0-3 meses', '3-6 meses', '6-9 meses', '9-12 meses'],
  },
  { nome: 'Tamanho único', tamanhos: ['Único'] },
];

const ORDEM_NOMES = [...GRADES[4].tamanhos, ...GRADES[0].tamanhos];

/** Nomes conhecidos primeiro, depois números em ordem crescente e, por fim, os demais. */
function posicao(nome: string): [grupo: number, ordem: number] {
  const conhecido = ORDEM_NOMES.indexOf(nome.toUpperCase());
  const indice = conhecido >= 0 ? conhecido : ORDEM_NOMES.indexOf(nome);
  if (indice >= 0) return [0, indice];
  return /^\d/.test(nome) ? [1, parseInt(nome, 10)] : [2, 0];
}

export function ordenarTamanhos<T extends { nome: string }>(tamanhos: T[]): T[] {
  return [...tamanhos].sort((a, b) => {
    const [grupoA, ordemA] = posicao(a.nome);
    const [grupoB, ordemB] = posicao(b.nome);
    return grupoA - grupoB || ordemA - ordemB;
  });
}
