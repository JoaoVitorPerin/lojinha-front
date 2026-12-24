import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL } from '../../../core/auth/auth.service';
import { ImagemProduto, Produto, TamanhoProduto } from '../../../models/produto.model';
import { imagemDaApi, produtoDaApi, produtosDaApi } from '../../catalogo/produto-api';

export interface DadosProduto {
  nome: string;
  categoriaId: string | null;
  descricao: string | null;
  precoCentavos: number;
  precoDescontoCentavos: number | null;
  /** Imagens na ordem de exibição; sem o campo, a API mantém as atuais. */
  imagemIds?: string[];
  ativo: boolean;
  /** Sem o campo, a API mantém a opção, os tamanhos e o estoque atuais. */
  isVestuario?: boolean;
  tamanhos?: (TamanhoProduto & {
    /** Quantidade antes da edição: a API aplica só a diferença e preserva vendas recentes. */
    quantidadeAnterior?: number;
  })[];
  /** Nulo vende sem controlar o estoque; ignorado no vestuário. */
  estoque?: number | null;
  /** Mesmo papel de `quantidadeAnterior`. */
  estoqueAnterior?: number;
}

@Injectable({ providedIn: 'root' })
export class AdminProdutoService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  listar(slug: string): Observable<Produto[]> {
    return this.http.get<unknown>(this.url(slug)).pipe(map(produtosDaApi));
  }

  criar(slug: string, dados: DadosProduto): Observable<Produto> {
    return this.http.post<unknown>(this.url(slug), dados).pipe(map(produtoDaApi));
  }

  atualizar(slug: string, id: string, dados: DadosProduto): Observable<Produto> {
    return this.http
      .put<unknown>(`${this.url(slug)}/${encodeURIComponent(id)}`, dados)
      .pipe(map(produtoDaApi));
  }

  /** Envia uma imagem; a API a apaga se ela não for usada ao salvar um produto. */
  enviarImagem(slug: string, arquivo: File): Observable<ImagemProduto> {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return this.http.post<unknown>(`${this.url(slug)}/images`, corpo).pipe(map(imagemDaApi));
  }

  private url(slug: string): string {
    return `${this.apiBaseUrl}/tenants/${encodeURIComponent(slug)}/admin/products`;
  }
}
