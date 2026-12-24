import { HttpClient } from '@angular/common/http';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap, throwError, timeout } from 'rxjs';
import { Loja } from '../../models/loja.model';
import { PLATFORM_ID } from '@angular/core';
import { palette, updatePrimaryPalette } from '@primeuix/themes';
import { API_BASE_URL } from '../auth/auth.service';
import { lojaDaApi } from './loja-api';
import { ehLojaSuspensa } from './loja-suspensa';

// Reserva para quando a API não responde. O id também liga a loja aos banners ainda mockados.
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
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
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

  /** Reflete na aplicação os dados que o lojista acabou de salvar. */
  atualizar(loja: Loja): void {
    const atualizada = this.comIdDoCatalogo(loja);
    this.cache.set(atualizada.slug, atualizada);
    this.definirAtual(atualizada);
  }

  private buscar(slug: string): Observable<Loja | null> {
    return this.http.get<unknown>(`${this.apiBaseUrl}/tenants/${slug}`).pipe(
      timeout(5000),
      map((resposta) => this.comIdDoCatalogo(lojaDaApi(resposta))),
      catchError((erro: unknown) => {
        // Suspensão não é falha da API: os dados locais não podem manter a loja no ar.
        if (ehLojaSuspensa(erro)) return throwError(() => erro);

        console.warn('Não foi possível carregar a loja pela API; usando os dados locais.', erro);
        return of(LOJAS_MOCK.find((loja) => loja.slug === slug) ?? null);
      }),
    );
  }

  // Banners mockados usam os ids locais; remover quando vierem da API.
  private comIdDoCatalogo(loja: Loja): Loja {
    return { ...loja, id: LOJAS_MOCK.find(({ slug }) => slug === loja.slug)?.id ?? loja.id };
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