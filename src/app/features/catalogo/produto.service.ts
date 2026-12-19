import { Injectable } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { Produto } from '../../models/produto.model';

const PRODUTOS_MOCK: Produto[] = [
  {
    id: 'p1',
    lojaId: '1',
    nome: 'Pão francês (kg)',
    precoCentavos: 2490,
    precoDescontoCentavos: 1890,
    imagemUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=640&q=80',
    resumoAvaliacoes: 'Clientes destacam o sabor e a qualidade deste produto.',
    avaliacoes: [
      {
        id: 'a1',
        autor: 'Cliente da loja',
        nota: 5,
        data: '2026-11-25T12:00:00',
        titulo: 'Muito bom!',
        comentario: 'Produto fresquinho e saboroso. Recomendo!',
      },
      {
        id: 'a2',
        autor: 'Cliente da loja',
        nota: 5,
        data: '2026-11-18T12:00:00',
        titulo: 'Ótima qualidade',
        comentario: 'Atendeu às expectativas e chegou bem embalado.',
      },
      {
        id: 'a3',
        autor: 'Cliente da loja',
        nota: 4,
        data: '2026-11-09T12:00:00',
        titulo: 'Gostei bastante',
        comentario: 'Boa qualidade, compraria novamente.',
      },
    ],
    ativo: true,
  },
  {
    id: 'p2',
    lojaId: '1',
    nome: 'Bolo de cenoura',
    precoCentavos: 3500,
    imagemUrl: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p3',
    lojaId: '1',
    nome: 'Café coado 500ml',
    precoCentavos: 1500,
    precoDescontoCentavos: 1200,
    imagemUrl: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p4',
    lojaId: '1',
    nome: 'Pão de forma',
    precoCentavos: 1890,
    imagemUrl: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p5',
    lojaId: '1',
    nome: 'Torrada',
    precoCentavos: 4000,
    precoDescontoCentavos: 3500,
    imagemUrl: 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p6',
    lojaId: '1',
    nome: 'Coca Cola 2L',
    precoCentavos: 1600,
    precoDescontoCentavos: 1200,
    imagemUrl: 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p7',
    lojaId: '1',
    nome: 'Suco de laranja',
    precoCentavos: 1890,
    imagemUrl: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p8',
    lojaId: '1',
    nome: 'Água mineral',
    precoCentavos: 3500,
    imagemUrl: 'https://images.unsplash.com/photo-1564419320461-6870880221ad?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p9',
    lojaId: '1',
    nome: 'Refrigerante 2L',
    precoCentavos: 1200,
    imagemUrl: 'https://images.unsplash.com/photo-1629203851122-3726ecdf080e?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p10',
    lojaId: '2',
    nome: 'Vestido midi',
    precoCentavos: 25000,
    precoDescontoCentavos: 18990,
    imagemUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
  {
    id: 'p11',
    lojaId: '2',
    nome: 'Blusa de linho',
    precoCentavos: 13000,
    precoDescontoCentavos: 9990,
    imagemUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=640&q=80',
    ativo: true,
  },
];

@Injectable({ providedIn: 'root' })
export class ProdutoService {
  // Quando o backend existir, troque por HttpClient mantendo a assinatura
  listar(lojaId: string): Observable<Produto[]> {
    return of(PRODUTOS_MOCK.filter((p) => p.lojaId === lojaId && p.ativo)).pipe(delay(150));
  }
}