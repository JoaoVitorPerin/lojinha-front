import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { mensagemErroApi } from '../../../core/http/api-error';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';
import { Observable, catchError, map, switchMap, tap, throwError } from 'rxjs';

interface EnderecoApi extends Endereco {
  isPreferred: boolean;
}

@Injectable({ providedIn: 'root' })
export class EnderecoService {
  private readonly tenant = inject(TenantService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly _enderecos = signal<Endereco[]>([]);
  private readonly _selecionadoId = signal<string | null>(null);
  private readonly _carregado = signal(false);
  private readonly _erro = signal('');
  private readonly _erroStatus = signal<number | null>(null);

  readonly enderecos = this._enderecos.asReadonly();
  readonly selecionadoId = this._selecionadoId.asReadonly();
  readonly carregado = this._carregado.asReadonly();
  readonly erro = this._erro.asReadonly();
  readonly erroStatus = this._erroStatus.asReadonly();

  constructor() {
    effect((onCleanup) => {
      const slug = this.tenant.slug();
      this._enderecos.set([]);
      this._selecionadoId.set(null);
      this._erro.set('');
      this._erroStatus.set(null);
      this._carregado.set(false);

      if (!slug || !isPlatformBrowser(this.platformId)) return;

      const subscription = this.listar(slug).subscribe({
        next: (enderecos) => this.definirEnderecos(enderecos),
        error: () => this._carregado.set(true),
        complete: () => this._carregado.set(true),
      });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  recarregar(): void {
    const slug = this.tenant.slug();
    if (!slug) return;

    this._carregado.set(false);
    this.listar(slug).subscribe({
      next: (enderecos) => {
        if (this.tenant.slug() === slug) this.definirEnderecos(enderecos);
      },
      error: () => {
        if (this.tenant.slug() === slug) this._carregado.set(true);
      },
      complete: () => {
        if (this.tenant.slug() === slug) this._carregado.set(true);
      },
    });
  }

  adicionar(endereco: Omit<Endereco, 'id'>): Observable<Endereco> {
    const slug = this.tenant.slug();
    if (!slug) return this.falhar('Não foi possível determinar a loja para salvar o endereço.');

    return this.comErro(
      'Não foi possível salvar o endereço.',
      this.http
        .post<unknown>(this.url(slug), this.paraApi(endereco))
        .pipe(
          map((resposta) => this.validarEnderecoApi(resposta)),
          tap((salvo) => this.adicionarAoEstado(salvo)),
        ),
    );
  }

  atualizar(endereco: Endereco): Observable<Endereco> {
    const slug = this.tenant.slug();
    if (!slug) return this.falhar('Não foi possível determinar a loja para atualizar o endereço.');

    const { id, ...dados } = endereco;
    return this.comErro(
      'Não foi possível atualizar o endereço.',
      this.http
        .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}`, this.paraApi(dados))
        .pipe(
          map((resposta) => this.validarEnderecoApi(resposta)),
          tap((salvo) => {
            if (salvo.id !== id) {
              throw this.respostaInvalida('A API retornou outro endereço ao atualizar.');
            }
            this.substituirNoEstado(salvo);
          }),
        ),
    );
  }

  selecionar(id: string): Observable<void> {
    const slug = this.tenant.slug();
    if (!slug) return this.falhar('Não foi possível determinar a loja para selecionar o endereço.');

    return this.comErro(
      'Não foi possível selecionar o endereço.',
      this.http
        .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}/preferred`, {})
        .pipe(
          map((resposta) => this.validarEnderecoApi(resposta)),
          tap((salvo) => {
            if (!salvo.isPreferred) {
              throw this.respostaInvalida('A API não confirmou o endereço preferencial.');
            }
            this.definirPreferencial(salvo);
          }),
          map(() => undefined),
        ),
    );
  }

  remover(id: string): Observable<void> {
    const slug = this.tenant.slug();
    if (!slug) return this.falhar('Não foi possível determinar a loja para remover o endereço.');

    return this.comErro(
      'Não foi possível remover o endereço.',
      this.http.delete<void>(`${this.url(slug)}/${encodeURIComponent(id)}`).pipe(
        switchMap(() => this.listar(slug)),
        tap((enderecos) => this.definirEnderecos(enderecos)),
        map(() => undefined),
      ),
    );
  }

  private listar(slug: string): Observable<EnderecoApi[]> {
    return this.comErro(
      'Não foi possível carregar os endereços salvos.',
      this.http.get<unknown>(this.url(slug)).pipe(
        map((resposta) => {
          if (!Array.isArray(resposta)) {
            throw this.respostaInvalida('A API retornou uma lista de endereços inválida.');
          }
          return resposta.map((endereco) => this.validarEnderecoApi(endereco));
        }),
      ),
    );
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/me/addresses`;
  }

  private paraApi(endereco: Omit<Endereco, 'id'>): Omit<Endereco, 'id'> {
    return {
      identificacao: endereco.identificacao.trim(),
      cep: endereco.cep.replace(/\D/g, '').replace(/(\d{5})(\d{3})/, '$1-$2'),
      logradouro: endereco.logradouro.trim(),
      numero: endereco.numero.trim(),
      complemento: endereco.complemento.trim(),
      referencia: endereco.referencia.trim(),
      bairro: endereco.bairro.trim(),
      cidade: endereco.cidade.trim(),
      uf: endereco.uf.trim().toUpperCase(),
    };
  }

  private validarEnderecoApi(valor: unknown): EnderecoApi {
    if (!valor || typeof valor !== 'object') {
      throw this.respostaInvalida('A API retornou um endereço inválido.');
    }

    const dados = valor as Record<string, unknown>;
    const camposTexto = [
      'id',
      'identificacao',
      'cep',
      'logradouro',
      'numero',
      'complemento',
      'referencia',
      'bairro',
      'cidade',
      'uf',
    ];
    if (
      camposTexto.some((campo) => typeof dados[campo] !== 'string') ||
      typeof dados['isPreferred'] !== 'boolean'
    ) {
      throw this.respostaInvalida('A API retornou um endereço em formato inválido.');
    }

    return valor as EnderecoApi;
  }

  private definirEnderecos(enderecos: EnderecoApi[]): void {
    this._enderecos.set(enderecos.map(({ isPreferred: _isPreferred, ...endereco }) => endereco));
    this._selecionadoId.set(enderecos.find((endereco) => endereco.isPreferred)?.id ?? null);
    this._carregado.set(true);
  }

  private adicionarAoEstado(endereco: EnderecoApi): void {
    const { isPreferred, ...dados } = endereco;
    this._enderecos.update((atuais) => [...atuais, dados]);
    if (isPreferred) this._selecionadoId.set(endereco.id);
  }

  private substituirNoEstado(endereco: EnderecoApi): void {
    const { isPreferred, ...dados } = endereco;
    this._enderecos.update((atuais) =>
      atuais.map((atual) => (atual.id === endereco.id ? dados : atual)),
    );
    if (isPreferred) {
      this._selecionadoId.set(endereco.id);
    } else if (this._selecionadoId() === endereco.id) {
      this._selecionadoId.set(null);
    }
  }

  private definirPreferencial(endereco: EnderecoApi): void {
    this._selecionadoId.set(endereco.id);
  }

  private comErro<T>(mensagem: string, requisicao: Observable<T>): Observable<T> {
    this._erro.set('');
    this._erroStatus.set(null);
    return requisicao.pipe(
      catchError((erro: unknown) => {
        const mensagemErro = mensagemErroApi(erro, mensagem);
        this._erro.set(mensagemErro);
        this._erroStatus.set(erro instanceof HttpErrorResponse ? erro.status : null);
        console.error(mensagem, erro);
        return throwError(() => erro);
      }),
    );
  }

  private falhar<T>(mensagem: string): Observable<T> {
    this._erro.set(mensagem);
    this._erroStatus.set(null);
    return throwError(() => new Error(mensagem));
  }

  private respostaInvalida(mensagem: string): HttpErrorResponse {
    return new HttpErrorResponse({
      error: { detail: mensagem },
      status: 502,
      statusText: 'Resposta inválida do serviço de endereços',
    });
  }
}
