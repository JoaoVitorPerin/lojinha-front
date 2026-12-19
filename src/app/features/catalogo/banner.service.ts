import { Injectable } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { Banner } from '../../models/banner.model';

const BANNERS_MOCK: Banner[] = [
  {
    id: 'padaria-destaque-paes',
    lojaId: '1',
    titulo: 'Pães fresquinhos todos os dias',
    descricao: 'Feitos com carinho para deixar sua mesa ainda mais especial.',
    imagemUrl:
      'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Pães artesanais recém-assados em uma padaria',
  },
  {
    id: 'padaria-destaque-bolos',
    lojaId: '1',
    titulo: 'Um bolo para cada momento',
    descricao: 'Escolha seu sabor favorito para compartilhar.',
    imagemUrl:
      'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Bolo decorado servido para compartilhar',
  },
  {
    id: 'padaria-destaque-cafe',
    lojaId: '1',
    titulo: 'Pausa para um café',
    descricao: 'A combinação perfeita para acompanhar suas delícias.',
    imagemUrl:
      'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Xícara de café recém-passado',
  },
  {
    id: 'moda-destaque-colecao',
    lojaId: '2',
    titulo: 'Descubra sua nova coleção',
    descricao: 'Peças versáteis para acompanhar o seu estilo.',
    imagemUrl:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Pessoas escolhendo roupas em uma loja de moda',
  },
  {
    id: 'moda-destaque-vestidos',
    lojaId: '2',
    titulo: 'Um look especial começa aqui',
    descricao: 'Encontre peças que combinam com você.',
    imagemUrl:
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Vestido feminino em exposição',
  },
  {
    id: 'moda-destaque-acessorios',
    lojaId: '2',
    titulo: 'Detalhes que fazem a diferença',
    descricao: 'Complete seu visual com os seus favoritos.',
    imagemUrl:
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85',
    textoAlternativo: 'Seleção de roupas e acessórios de moda',
  },
];

@Injectable({ providedIn: 'root' })
export class BannerService {
  listar(lojaId: string): Observable<Banner[]> {
    return of(BANNERS_MOCK.filter((banner) => banner.lojaId === lojaId)).pipe(delay(150));
  }
}
