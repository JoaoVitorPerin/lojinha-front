import { HttpErrorResponse } from '@angular/common/http';

/** A API responde assim a qualquer rota de uma loja suspensa pela administração da plataforma. */
export function ehLojaSuspensa(erro: unknown): boolean {
  return (
    erro instanceof HttpErrorResponse &&
    erro.status === 403 &&
    (erro.error as { codigo?: unknown } | null)?.codigo === 'loja_suspensa'
  );
}
