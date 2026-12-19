import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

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

function ehTextoOpcional(valor: unknown): valor is string | undefined {
  return valor === undefined || typeof valor === 'string';
}

function ehDadosConta(valor: unknown): valor is DadosConta {
  if (!valor || typeof valor !== 'object') return false;

  const dados = valor as Record<string, unknown>;
  return (
    typeof dados['nomeCompleto'] === 'string' &&
    typeof dados['telefone'] === 'string' &&
    typeof dados['receberOfertas'] === 'boolean' &&
    ehTextoOpcional(dados['cpfCnpj']) &&
    ehTextoOpcional(dados['email']) &&
    ehTextoOpcional(dados['codigoIndicacao'])
  );
}

@Injectable({ providedIn: 'root' })
export class DadosContaService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly _perfilAtual = signal<PerfilContaAtual | null>(null);

  readonly perfilAtual = this._perfilAtual.asReadonly();

  carregar(lojaSlug: string): DadosConta | null {
    if (!isPlatformBrowser(this.platformId)) return null;

    try {
      const bruto = localStorage.getItem(`dados-conta:${lojaSlug}`);
      if (!bruto) {
        this._perfilAtual.set({ lojaSlug, dados: null });
        return null;
      }

      const dados: unknown = JSON.parse(bruto);
      if (!ehDadosConta(dados)) throw new Error('Formato inválido para os dados da conta.');
      this._perfilAtual.set({ lojaSlug, dados });
      return dados;
    } catch (erro) {
      this._perfilAtual.set({ lojaSlug, dados: null });
      console.error('Não foi possível carregar os dados da conta.', erro);
      throw new Error('Não foi possível carregar os dados salvos neste navegador.');
    }
  }

  salvar(lojaSlug: string, dados: DadosConta): void {
    if (!isPlatformBrowser(this.platformId)) {
      throw new Error('O salvamento dos dados da conta só está disponível no navegador.');
    }

    try {
      localStorage.setItem(`dados-conta:${lojaSlug}`, JSON.stringify(dados));
      this._perfilAtual.set({ lojaSlug, dados });
    } catch (erro) {
      console.error('Não foi possível salvar os dados da conta.', erro);
      throw new Error('Não foi possível salvar seus dados neste navegador.');
    }
  }
}
