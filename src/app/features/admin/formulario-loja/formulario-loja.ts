import { AbstractControl, FormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { Observable, concat, defer, last, of, switchMap, tap } from 'rxjs';
import { Loja, TemaLoja } from '../../../models/loja.model';
import { ImagemProduto } from '../../../models/produto.model';

export interface DadosLoja {
  nome: string;
  whatsapp: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  /** Imagens recém-enviadas; a API as usa no lugar dos endereços. */
  logoImagemId: string | null;
  faviconImagemId: string | null;
  tema: TemaLoja;
}

export interface ImagemLoja {
  /** Endereço salvo na loja ou prévia local do arquivo escolhido; vazio quando não há imagem. */
  url: string;
  /** Só enquanto a imagem escolhida não foi salva na loja. */
  arquivo?: File;
  /** Preenchido depois do envio à API. */
  id?: string;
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
    logo: fb.nonNullable.control<ImagemLoja>({ url: '' }),
    favicon: fb.nonNullable.control<ImagemLoja>({ url: '' }),
    primaria: ['#0a58ca'],
    fundo: ['#ffffff'],
    texto: ['#222222'],
  });
}

export function preencherFormularioLoja(formulario: FormularioLoja, loja: Loja): void {
  formulario.reset({
    nome: loja.nome,
    whatsapp: loja.whatsapp,
    logo: { url: loja.logoUrl ?? '' },
    favicon: { url: loja.faviconUrl ?? '' },
    ...loja.tema,
  });
}

export function dadosDoFormularioLoja(formulario: FormularioLoja): DadosLoja {
  const { nome, whatsapp, logo, favicon, primaria, fundo, texto } = formulario.getRawValue();
  return {
    nome: nome.trim(),
    whatsapp: normalizarWhatsapp(whatsapp),
    logoUrl: enderecoSalvo(logo),
    faviconUrl: enderecoSalvo(favicon),
    logoImagemId: logo.id ?? null,
    faviconImagemId: favicon.id ?? null,
    tema: { primaria, fundo, texto },
  };
}

/** A prévia de um arquivo só existe neste navegador e não pode ir para a API. */
function enderecoSalvo({ url, arquivo }: ImagemLoja): string | null {
  return arquivo ? null : url || null;
}

export function temImagemNova(formulario: FormularioLoja): boolean {
  const { logo, favicon } = formulario.getRawValue();
  return !!(logo.arquivo || favicon.arquivo);
}

/**
 * Envia as imagens escolhidas e depois salva a loja. Os IDs ficam no formulário, para não
 * reenviar os arquivos se algo falhar no caminho.
 */
export function salvarComImagens(
  formulario: FormularioLoja,
  enviar: (arquivo: File) => Observable<ImagemProduto>,
  salvar: (dados: DadosLoja) => Observable<Loja>,
): Observable<Loja> {
  const { logo, favicon } = formulario.controls;
  const envios = [logo, favicon].flatMap((controle) => {
    const { arquivo, id } = controle.value;
    return arquivo && !id
      ? [enviar(arquivo).pipe(tap((imagem) => controle.setValue({ ...controle.value, id: imagem.id })))]
      : [];
  });
  return concat(...envios, of(null)).pipe(
    last(),
    switchMap(() => defer(() => salvar(dadosDoFormularioLoja(formulario)))),
  );
}
