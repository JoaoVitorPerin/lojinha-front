import { Loja } from '../../models/loja.model';

function textoOpcional(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.trim() ? valor : undefined;
}

/** Valida a loja recebida da API antes de usá-la na aplicação. */
export function lojaDaApi(valor: unknown): Loja {
  const loja = (valor ?? {}) as Record<string, unknown>;
  const tema = (loja['tema'] ?? {}) as Record<string, unknown>;
  const { id, slug, nome, whatsapp } = loja;
  const { primaria, fundo, texto } = tema;

  if (
    typeof id !== 'string' ||
    typeof slug !== 'string' ||
    typeof nome !== 'string' ||
    typeof whatsapp !== 'string' ||
    typeof primaria !== 'string' ||
    typeof fundo !== 'string' ||
    typeof texto !== 'string'
  ) {
    throw new Error('A API retornou os dados da loja em um formato inválido.');
  }

  return {
    id,
    slug,
    nome,
    whatsapp,
    logoUrl: textoOpcional(loja['logoUrl']),
    faviconUrl: textoOpcional(loja['faviconUrl']),
    tema: { primaria, fundo, texto },
  };
}
