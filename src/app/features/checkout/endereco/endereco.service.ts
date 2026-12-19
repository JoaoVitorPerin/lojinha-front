import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { TenantService } from '../../../core/tenant/tenant.service';
import { Endereco } from '../../../models/endereco.model';

interface EnderecosSalvos {
  enderecos: Endereco[];
  selecionadoId: string | null;
}

function ehEnderecoValido(valor: unknown): valor is Endereco {
  if (!valor || typeof valor !== 'object') return false;

  const endereco = valor as Record<string, unknown>;
  return (
    typeof endereco['id'] === 'string' &&
    typeof endereco['identificacao'] === 'string' &&
    typeof endereco['cep'] === 'string' &&
    typeof endereco['logradouro'] === 'string' &&
    typeof endereco['numero'] === 'string' &&
    typeof endereco['complemento'] === 'string' &&
    typeof endereco['referencia'] === 'string' &&
    typeof endereco['bairro'] === 'string' &&
    typeof endereco['cidade'] === 'string' &&
    typeof endereco['uf'] === 'string'
  );
}

@Injectable({ providedIn: 'root' })
export class EnderecoService {
  private readonly tenant = inject(TenantService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly _enderecos = signal<Endereco[]>([]);
  private readonly _selecionadoId = signal<string | null>(null);
  private readonly _carregado = signal(false);
  private readonly _erro = signal('');

  readonly enderecos = this._enderecos.asReadonly();
  readonly selecionadoId = this._selecionadoId.asReadonly();
  readonly carregado = this._carregado.asReadonly();
  readonly erro = this._erro.asReadonly();

  constructor() {
    effect(() => {
      const slug = this.tenant.slug();
      this._erro.set('');

      if (!slug) {
        this._enderecos.set([]);
        this._selecionadoId.set(null);
        this._carregado.set(false);
        return;
      }

      const salvos = this.ler(slug);
      this._enderecos.set(salvos.enderecos);
      this._selecionadoId.set(salvos.selecionadoId);
      this._carregado.set(true);
    });
  }

  adicionar(endereco: Omit<Endereco, 'id'>): boolean {
    this._erro.set('');
    const novoEndereco: Endereco = {
      ...endereco,
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    };
    const enderecosAnteriores = this._enderecos();
    const selecionadoAnterior = this._selecionadoId();
    const enderecos = [...this._enderecos(), novoEndereco];
    this._enderecos.set(enderecos);
    this._selecionadoId.set(novoEndereco.id);
    if (this.gravar()) return true;

    this._enderecos.set(enderecosAnteriores);
    this._selecionadoId.set(selecionadoAnterior);
    return false;
  }

  atualizar(endereco: Endereco): boolean {
    this._erro.set('');
    const enderecosAnteriores = this._enderecos();
    if (!enderecosAnteriores.some((salvo) => salvo.id === endereco.id)) {
      this._erro.set('Não foi possível encontrar o endereço para atualizar.');
      return false;
    }

    this._enderecos.update((enderecos) =>
      enderecos.map((salvo) => (salvo.id === endereco.id ? endereco : salvo)),
    );
    if (this.gravar()) return true;

    this._enderecos.set(enderecosAnteriores);
    return false;
  }

  selecionar(id: string): boolean {
    this._erro.set('');
    if (!this._enderecos().some((endereco) => endereco.id === id)) {
      this._erro.set('Não foi possível encontrar o endereço selecionado.');
      return false;
    }

    const selecionadoAnterior = this._selecionadoId();
    this._selecionadoId.set(id);
    if (this.gravar()) return true;

    this._selecionadoId.set(selecionadoAnterior);
    return false;
  }

  remover(id: string): boolean {
    this._erro.set('');
    const enderecosAnteriores = this._enderecos();
    if (!enderecosAnteriores.some((endereco) => endereco.id === id)) {
      this._erro.set('Não foi possível encontrar o endereço para remover.');
      return false;
    }

    const selecionadoAnterior = this._selecionadoId();
    const enderecos = enderecosAnteriores.filter((endereco) => endereco.id !== id);
    this._enderecos.set(enderecos);
    if (selecionadoAnterior === id) {
      this._selecionadoId.set(enderecos[0]?.id ?? null);
    }
    if (this.gravar()) return true;

    this._enderecos.set(enderecosAnteriores);
    this._selecionadoId.set(selecionadoAnterior);
    return false;
  }

  private ler(slug: string): EnderecosSalvos {
    if (!isPlatformBrowser(this.platformId)) {
      return { enderecos: [], selecionadoId: null };
    }

    try {
      const bruto = localStorage.getItem(`enderecos:${slug}`);
      if (!bruto) return { enderecos: [], selecionadoId: null };

      const dados: unknown = JSON.parse(bruto);
      if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        throw new Error('Formato inválido para endereços salvos.');
      }

      const registro = dados as { enderecos?: unknown; selecionadoId?: unknown };
      if (!Array.isArray(registro.enderecos)) {
        throw new Error('Lista de endereços inválida.');
      }

      const enderecos = registro.enderecos.filter(ehEnderecoValido);
      const idSalvo =
        typeof registro.selecionadoId === 'string' &&
        enderecos.some((endereco) => endereco.id === registro.selecionadoId)
          ? registro.selecionadoId
          : enderecos[0]?.id ?? null;

      return { enderecos, selecionadoId: idSalvo };
    } catch (erro) {
      console.error('Não foi possível carregar os endereços salvos.', erro);
      this._erro.set('Não foi possível carregar os endereços salvos neste navegador.');
      return { enderecos: [], selecionadoId: null };
    }
  }

  private gravar(): boolean {
    this._erro.set('');
    const slug = this.tenant.slug();
    if (!slug) {
      this._erro.set('Não foi possível determinar a loja para salvar o endereço.');
      return false;
    }
    if (!isPlatformBrowser(this.platformId)) return false;

    try {
      const dados: EnderecosSalvos = {
        enderecos: this._enderecos(),
        selecionadoId: this._selecionadoId(),
      };
      localStorage.setItem(`enderecos:${slug}`, JSON.stringify(dados));
      this._erro.set('');
      return true;
    } catch (erro) {
      console.error('Não foi possível salvar os endereços.', erro);
      this._erro.set('Não foi possível salvar o endereço neste navegador.');
      return false;
    }
  }
}
