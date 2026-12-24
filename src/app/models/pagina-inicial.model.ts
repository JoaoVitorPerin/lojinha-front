export interface Beneficio {
  /** Classe do PrimeIcons, como `pi-truck`. */
  icone: string;
  titulo: string;
  subtitulo?: string;
}

export interface Banner {
  imagemId: string;
  imagemUrl: string;
  titulo: string;
}

/** `novidades` e `ofertas` se atualizam sozinhos; `selecionados` mostra os produtos escolhidos. */
export const TIPOS_CARROSSEL = ['selecionados', 'novidades', 'ofertas'] as const;
export type TipoCarrossel = (typeof TIPOS_CARROSSEL)[number];

export interface Carrossel {
  titulo: string;
  tipo: TipoCarrossel;
  produtoIds: string[];
}

export interface PaginaInicial {
  beneficios: Beneficio[];
  banners: Banner[];
  carrosseis: Carrossel[];
}
