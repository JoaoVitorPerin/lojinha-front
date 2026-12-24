import {
  Banner,
  Beneficio,
  Carrossel,
  PaginaInicial,
  TIPOS_CARROSSEL,
} from '../../models/pagina-inicial.model';

type Campos = Record<string, unknown>;

function invalida(): never {
  throw new Error('A API retornou a página inicial em um formato inválido.');
}

function lista<T>(valor: unknown, ler: (item: Campos) => T): T[] {
  return Array.isArray(valor) ? valor.map((item) => ler((item ?? {}) as Campos)) : invalida();
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor : invalida();
}

function beneficio({ icone, titulo, subtitulo }: Campos): Beneficio {
  return {
    icone: texto(icone),
    titulo: texto(titulo),
    subtitulo: typeof subtitulo === 'string' ? subtitulo : undefined,
  };
}

function banner({ imagemId, imagemUrl, titulo }: Campos): Banner {
  return { imagemId: texto(imagemId), imagemUrl: texto(imagemUrl), titulo: texto(titulo) };
}

function carrossel({ titulo, tipo, produtoIds }: Campos): Carrossel {
  return {
    titulo: texto(titulo),
    tipo: TIPOS_CARROSSEL.find((conhecido) => conhecido === tipo) ?? invalida(),
    produtoIds: Array.isArray(produtoIds) ? produtoIds.map(texto) : invalida(),
  };
}

/** Valida a página inicial recebida da API antes de usá-la na aplicação. */
export function paginaInicialDaApi(valor: unknown): PaginaInicial {
  const { beneficios, banners, carrosseis } = (valor ?? {}) as Campos;
  return {
    beneficios: lista(beneficios, beneficio),
    banners: lista(banners, banner),
    carrosseis: lista(carrosseis, carrossel),
  };
}
