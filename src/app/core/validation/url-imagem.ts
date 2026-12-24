import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Aceita vazio, https:// ou um caminho do próprio site iniciado por uma única /. */
export function validarUrlImagem(controle: AbstractControl<string>): ValidationErrors | null {
  const url = controle.value.trim();
  if (!url) return null;
  return /^(?:https:\/\/[^\s\\/]|\/(?!\/))[^\s\\]*$/i.test(url) ? null : { urlInvalida: true };
}
