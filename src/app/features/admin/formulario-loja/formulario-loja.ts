import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { validarUrlImagem } from '../../../core/validation/url-imagem';
import { Loja, TemaLoja } from '../../../models/loja.model';

export interface DadosLoja {
  nome: string;
  whatsapp: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  tema: TemaLoja;
}

export type FormularioLoja = ReturnType<typeof criarFormularioLoja>;

/** Números sem o código do país (10 ou 11 dígitos) recebem o 55 do Brasil. */
function normalizarWhatsapp(valor: string): string {
  const numeros = valor.replace(/\D/g, '');
  return numeros.length === 10 || numeros.length === 11 ? `55${numeros}` : numeros;
}

function validarWhatsapp(controle: AbstractControl<string>): ValidationErrors | null {
  return /^55\d{10,11}$/.test(normalizarWhatsapp(controle.value))
    ? null
    : { whatsappInvalido: true };
}

/** Dados da loja editados pelo lojista e pela conta master, com as mesmas regras. */
export function criarFormularioLoja(fb: FormBuilder) {
  return fb.nonNullable.group({
    nome: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    whatsapp: ['', [validarWhatsapp]],
    logoUrl: ['', [Validators.maxLength(500), validarUrlImagem]],
    faviconUrl: ['', [Validators.maxLength(500), validarUrlImagem]],
    primaria: ['#0a58ca'],
    fundo: ['#ffffff'],
    texto: ['#222222'],
  });
}

export function preencherFormularioLoja(formulario: FormularioLoja, loja: Loja): void {
  formulario.reset({
    nome: loja.nome,
    whatsapp: loja.whatsapp,
    logoUrl: loja.logoUrl ?? '',
    faviconUrl: loja.faviconUrl ?? '',
    ...loja.tema,
  });
}

export function dadosDoFormularioLoja(formulario: FormularioLoja): DadosLoja {
  const { nome, whatsapp, logoUrl, faviconUrl, primaria, fundo, texto } = formulario.getRawValue();
  return {
    nome: nome.trim(),
    whatsapp: normalizarWhatsapp(whatsapp),
    logoUrl: logoUrl.trim() || null,
    faviconUrl: faviconUrl.trim() || null,
    tema: { primaria, fundo, texto },
  };
}
