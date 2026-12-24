const TAMANHO_MAXIMO_IMAGEM = 10 * 1024 * 1024;
const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];

/** Valor do atributo `accept` dos campos de imagem. */
export const ACEITA_IMAGENS = TIPOS_IMAGEM.join(',');
export const ERRO_IMAGEM_RECUSADA = 'Use imagens JPG, PNG ou WebP de até 10 MB.';

/** Mesmos limites da API, para avisar antes do envio. */
export function imagemAceita({ type, size }: File): boolean {
  return TIPOS_IMAGEM.includes(type) && size > 0 && size <= TAMANHO_MAXIMO_IMAGEM;
}
