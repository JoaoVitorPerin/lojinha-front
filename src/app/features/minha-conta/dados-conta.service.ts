import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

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
      cpfCnpj: usuario.cpfCnpj ?? usuario.cpf,
      email: usuario.email,
      codigoIndicacao: usuario.codigoIndicacao,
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
}
