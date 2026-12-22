import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { API_BASE_URL, AuthService, UsuarioAutenticado } from '../../core/auth/auth.service';
import { normalizarDocumentoFiscal } from '../../core/validation/documento-fiscal';
import { Observable, map, tap, throwError } from 'rxjs';

export interface DadosConta {
  nomeCompleto: string;
  telefone: string;
  receberOfertas: boolean;
  cpfCnpj?: string;
  email?: string;
  codigoIndicacao?: string;
}

export interface PerfilContaAtual {
  lojaSlug: string;
  dados: DadosConta | null;
}

@Injectable({ providedIn: 'root' })
export class DadosContaService {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly _perfilAtual = signal<PerfilContaAtual | null>(null);

  readonly perfilAtual = this._perfilAtual.asReadonly();

  carregar(lojaSlug: string): DadosConta | null {
    const usuario = this.auth.usuarioDoTenant(lojaSlug);
    if (!usuario) {
      this._perfilAtual.set({ lojaSlug, dados: null });
      return null;
    }

    const dados: DadosConta = {
      nomeCompleto: usuario.name ?? '',
      telefone: usuario.phone ?? '',
      receberOfertas: usuario.receberOfertas ?? false,
      cpfCnpj: usuario.cpfCnpj ?? usuario.cpf ?? undefined,
      email: usuario.email,
      codigoIndicacao: usuario.codigoIndicacao ?? undefined,
    };
    this._perfilAtual.set({ lojaSlug, dados });
    return dados;
  }

  salvar(lojaSlug: string, dados: DadosConta): void {
    const usuario = this.auth.usuarioDoTenant(lojaSlug);
    if (!usuario) throw new Error('Entre na sua conta para atualizar seus dados.');

    const atualizado = {
      ...usuario,
      name: dados.nomeCompleto,
      phone: dados.telefone,
      cpf: dados.cpfCnpj,
      cpfCnpj: dados.cpfCnpj,
      email: dados.email ?? usuario.email,
      receberOfertas: dados.receberOfertas,
      codigoIndicacao: dados.codigoIndicacao,
    };

    this.auth.atualizarUsuario(lojaSlug, atualizado);
    this._perfilAtual.set({ lojaSlug, dados });
  }

  atualizarNoServidor(lojaSlug: string, dados: DadosConta): Observable<DadosConta> {
    const usuarioAtual = this.auth.usuarioDoTenant(lojaSlug);
    if (!usuarioAtual) {
      return throwError(() => new Error('Entre na sua conta para atualizar seus dados.'));
    }

    const url = `${this.apiBaseUrl}/tenants/${encodeURIComponent(lojaSlug)}/me`;
    return this.http
      .put<unknown>(url, {
        name: dados.nomeCompleto,
        phone: dados.telefone.replace(/\D/g, ''),
        cpfCnpj: normalizarDocumentoFiscal(dados.cpfCnpj ?? ''),
        receberOfertas: dados.receberOfertas,
        codigoIndicacao: dados.codigoIndicacao?.trim() ?? '',
      })
      .pipe(
        map((resposta) => this.validarRespostaPerfil(resposta)),
        map((usuario) => {
          const atualizado: UsuarioAutenticado = {
            ...usuarioAtual,
            ...usuario,
            cpfCnpj: usuario.cpf,
          };
          this.auth.atualizarUsuario(lojaSlug, atualizado);

          return {
            nomeCompleto: usuario.name ?? '',
            telefone: usuario.phone ?? '',
            receberOfertas: usuario.receberOfertas ?? false,
            cpfCnpj: usuario.cpf ?? undefined,
            email: usuario.email,
            codigoIndicacao: usuario.codigoIndicacao ?? undefined,
          };
        }),
        tap((perfil) => this._perfilAtual.set({ lojaSlug, dados: perfil })),
      );
  }

  private validarRespostaPerfil(valor: unknown): UsuarioAutenticado {
    if (!valor || typeof valor !== 'object') {
      throw new HttpErrorResponse({
        error: valor,
        status: 502,
        statusText: 'Resposta inválida do serviço de perfil',
      });
    }

    const usuario = valor as Record<string, unknown>;
    if (
      typeof usuario['id'] !== 'string' ||
      typeof usuario['email'] !== 'string' ||
      typeof usuario['name'] !== 'string' ||
      typeof usuario['phone'] !== 'string' ||
      (usuario['cpf'] != null && typeof usuario['cpf'] !== 'string') ||
      typeof usuario['receberOfertas'] !== 'boolean' ||
      (usuario['codigoIndicacao'] != null &&
        typeof usuario['codigoIndicacao'] !== 'string')
    ) {
      throw new HttpErrorResponse({
        error: valor,
        status: 502,
        statusText: 'Resposta inválida do serviço de perfil',
      });
    }

    return {
      id: usuario['id'],
      email: usuario['email'],
      name: usuario['name'],
      phone: usuario['phone'],
      cpf: typeof usuario['cpf'] === 'string' ? usuario['cpf'] : null,
      receberOfertas: usuario['receberOfertas'],
      codigoIndicacao:
        typeof usuario['codigoIndicacao'] === 'string' ? usuario['codigoIndicacao'] : null,
    };
  }
}
