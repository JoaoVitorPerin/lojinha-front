import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Loja } from '../../models/loja.model';
import { Endereco } from '../../models/endereco.model';
import { ItemCarrinho } from '../../models/itemCarrinho.model';
import { Pedido } from '../../models/pedido.model';
import { ehNomeTamanhoValido } from '../../models/produto.model';

interface NovoPedido {
  loja: Loja;
  itens: ItemCarrinho[];
  endereco: Endereco;
}

function ehItemValido(valor: unknown): valor is ItemCarrinho {
  if (!valor || typeof valor !== 'object') return false;
  const item = valor as Record<string, unknown>;
  return (
    typeof item['produtoId'] === 'string' &&
    typeof item['nome'] === 'string' &&
    Number.isInteger(item['precoCentavos']) &&
    Number.isInteger(item['quantidade']) &&
    (item['imagemUrl'] === undefined || typeof item['imagemUrl'] === 'string') &&
    (item['tamanho'] === undefined || ehNomeTamanhoValido(item['tamanho']))
  );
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

function ehPedidoValido(valor: unknown): valor is Pedido {
  if (!valor || typeof valor !== 'object') return false;

  const pedido = valor as Record<string, unknown>;
  const itens = pedido['itens'];
  return (
    typeof pedido['id'] === 'string' &&
    typeof pedido['lojaId'] === 'string' &&
    typeof pedido['lojaSlug'] === 'string' &&
    typeof pedido['lojaNome'] === 'string' &&
    typeof pedido['criadoEm'] === 'string' &&
    (pedido['status'] === undefined || pedido['status'] === 'aguardando-whatsapp') &&
    Array.isArray(itens) &&
    itens.every(ehItemValido) &&
    ehEnderecoValido(pedido['endereco']) &&
    typeof pedido['totalProdutosCentavos'] === 'number' &&
    Number.isInteger(pedido['totalProdutosCentavos']) &&
    pedido['totalProdutosCentavos'] >= 0
  );
}

@Injectable({ providedIn: 'root' })
export class PedidoService {
  private readonly platformId = inject(PLATFORM_ID);

  registrar(dados: NovoPedido): Pedido | null {
    if (
      !isPlatformBrowser(this.platformId) ||
      dados.itens.length === 0 ||
      !dados.endereco.id
    ) {
      return null;
    }

    const id = this.gerarId();
    const pedido: Pedido = {
      id,
      lojaId: dados.loja.id,
      lojaSlug: dados.loja.slug,
      lojaNome: dados.loja.nome,
      criadoEm: new Date().toISOString(),
      status: 'aguardando-whatsapp',
      itens: dados.itens.map(({ disponivel: _, ...item }) => item),
      endereco: { ...dados.endereco },
      totalProdutosCentavos: dados.itens.reduce(
        (total, item) => total + item.precoCentavos * item.quantidade,
        0,
      ),
    };

    try {
      localStorage.setItem(`pedido:${dados.loja.slug}:${id}`, JSON.stringify(pedido));
      return pedido;
    } catch (erro) {
      console.error('Não foi possível registrar o pedido neste navegador.', erro);
      return null;
    }
  }

  buscar(lojaSlug: string, id: string): Pedido | null {
    if (!isPlatformBrowser(this.platformId)) return null;

    try {
      const bruto = localStorage.getItem(`pedido:${lojaSlug}:${id}`);
      if (!bruto) return null;

      const pedido: unknown = JSON.parse(bruto);
      return ehPedidoValido(pedido) && pedido.id === id && pedido.lojaSlug === lojaSlug
        ? pedido
        : null;
    } catch (erro) {
      console.error('Não foi possível carregar o pedido registrado.', erro);
      return null;
    }
  }

  listar(lojaSlug: string): Pedido[] {
    if (!isPlatformBrowser(this.platformId)) return [];

    const prefixo = `pedido:${lojaSlug}:`;
    const pedidos: Pedido[] = [];

    try {
      for (let indice = 0; indice < localStorage.length; indice += 1) {
        const chave = localStorage.key(indice);
        if (!chave?.startsWith(prefixo)) continue;

        const bruto = localStorage.getItem(chave);
        if (!bruto) continue;

        const pedido: unknown = JSON.parse(bruto);
        if (
          ehPedidoValido(pedido) &&
          pedido.lojaSlug === lojaSlug &&
          chave === `${prefixo}${pedido.id}`
        ) {
          pedidos.push(pedido);
        }
      }
    } catch (erro) {
      console.error('Não foi possível listar os pedidos salvos neste navegador.', erro);
      throw new Error('Não foi possível carregar seus pedidos salvos neste navegador.');
    }

    return pedidos.sort(
      (pedidoA, pedidoB) => Date.parse(pedidoB.criadoEm) - Date.parse(pedidoA.criadoEm),
    );
  }

  private gerarId(): string {
    const horario = Date.now().toString(36).toUpperCase();
    const sufixo = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `PED-${horario}-${sufixo}`;
  }
}
