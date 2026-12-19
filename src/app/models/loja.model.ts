export interface TemaLoja {
  primaria: string;
  fundo: string;
  texto: string;
}

export interface Loja {
  id: string;
  slug: string;
  nome: string;
  logoUrl?: string;
  whatsapp: string;
  tema: TemaLoja;
}