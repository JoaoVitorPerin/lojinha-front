import { HttpErrorResponse } from '@angular/common/http';

function mensagemDoCorpo(corpo: unknown): string | null {
  if (typeof corpo === 'string' && corpo.trim()) return corpo.trim();
  if (!corpo || typeof corpo !== 'object') return null;

  const dados = corpo as Record<string, unknown>;
  if (typeof dados['detail'] === 'string' && dados['detail'].trim()) {
    return dados['detail'].trim();
  }

  const erros = dados['errors'];
  if (erros && typeof erros === 'object') {
    const mensagens = Object.values(erros as Record<string, unknown>)
      .flatMap((valor) => (Array.isArray(valor) ? valor : [valor]))
      .filter((valor): valor is string => typeof valor === 'string' && !!valor.trim());
    if (mensagens.length) return mensagens.join(' ');
  }

  if (
    typeof dados['title'] === 'string' &&
    dados['title'].trim() &&
    !['conflict', 'bad request', 'one or more validation errors occurred.'].includes(
      dados['title'].trim().toLowerCase(),
    )
  ) {
    return dados['title'].trim();
  }

  return null;
}

export function mensagemErroApi(
  erro: unknown,
  alternativa: string,
  conflito = alternativa,
): string {
  if (!(erro instanceof HttpErrorResponse)) {
    return erro instanceof Error ? erro.message : alternativa;
  }

  if (erro.status === 401) return 'Sua sessão expirou. Entre novamente para continuar.';

  const mensagem = mensagemDoCorpo(erro.error);
  if (mensagem) return mensagem;
  if (erro.status === 409) return conflito;
  if (erro.status === 400 || erro.status === 422) {
    return 'Confira os dados informados e tente novamente.';
  }
  return alternativa;
}
