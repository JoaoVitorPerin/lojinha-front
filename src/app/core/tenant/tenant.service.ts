import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, delay, of, tap } from 'rxjs';
import { Loja } from '../../models/loja.model';
import { PLATFORM_ID } from '@angular/core';
import { palette, updatePrimaryPalette } from '@primeuix/themes';

// Dados falsos por enquanto. Depois isso vira uma chamada HttpClient.
const LOJAS_MOCK: Loja[] = [
  {
    id: '1',
    slug: 'padaria-do-ze',
    nome: 'Padaria do Zé',
    logoUrl: '/logos/padaria-do-ze.svg',
    faviconUrl: '/favicons/padaria-do-ze.svg',
    whatsapp: '5541992798645',
    tema: { primaria: '#d62828', fundo: '#fff8f0', texto: '#2b2b2b' },
  },
  {
    id: '2',
    slug: 'moda-bella',
    nome: 'Moda Bella',
    logoUrl: '/logos/moda-bella.svg',
    faviconUrl: '/favicons/moda-bella.svg',
    whatsapp: '5541999990002',
    tema: { primaria: '#6a4c93', fundo: '#ffffff', texto: '#1f1f1f' },
  },
];

const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
const COR_VALIDA = /^#[0-9a-fA-F]{6}$/;

@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly document = inject(DOCUMENT);
  private readonly cache = new Map<string, Loja>();
  private readonly _loja = signal<Loja | null>(null);
  private readonly platformId = inject(PLATFORM_ID);

  /** Loja atual (somente leitura). Use `tenant.loja()` nos componentes. */
  readonly loja = this._loja.asReadonly();
  readonly slug = computed(() => this._loja()?.slug ?? null);

  /** Carrega a loja pelo slug, define como atual e aplica o tema. */
  carregar(slug: string): Observable<Loja | null> {
    const chave = slug.trim().toLowerCase();

    // Rejeita slugs malformados antes de qualquer busca
    if (!SLUG_VALIDO.test(chave)) {
      return of(null);
    }

    const emCache = this.cache.get(chave);
    if (emCache) {
      this.definirAtual(emCache);
      return of(emCache);
    }

    return this.buscar(chave).pipe(
      tap((loja) => {
        if (loja) {
          this.cache.set(chave, loja);
          this.definirAtual(loja);
        }
      }),
    );
  }

  // Único ponto que troca quando o backend existir
  private buscar(slug: string): Observable<Loja | null> {
    const loja = LOJAS_MOCK.find((l) => l.slug === slug) ?? null;
    return of(loja).pipe(delay(150));
  }

  private definirAtual(loja: Loja): void {
    this._loja.set(loja);
    this.aplicarTema(loja);
  }

  private aplicarTema(loja: Loja): void {
    const estilo = this.document.documentElement.style;
    const { primaria, fundo, texto } = loja.tema;

    if (COR_VALIDA.test(primaria)) estilo.setProperty('--cor-primaria', primaria);
    if (COR_VALIDA.test(fundo)) estilo.setProperty('--cor-fundo', fundo);
    if (COR_VALIDA.test(texto)) estilo.setProperty('--cor-texto', texto);

    // Tema dos componentes PrimeNG (botões, inputs etc.)
    if (isPlatformBrowser(this.platformId) && COR_VALIDA.test(primaria)) {
      updatePrimaryPalette(palette(primaria));
    }
  }
}