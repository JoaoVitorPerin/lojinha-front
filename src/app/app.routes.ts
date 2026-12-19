import { Routes } from '@angular/router';
import { tenantResolver } from './core/tenant/tenant.resolver';

export const routes: Routes = [
  {
    path: 'nao-encontrada',
    loadComponent: () =>
      import('./features/nao-encontrada/nao-encontrada').then((m) => m.NaoEncontrada),
  },
  {
    path: ':loja',
    resolve: { tenant: tenantResolver },
    children: [
      {
        path: 'carrinho',
        loadComponent: () =>
          import('./features/carrinho/carrinho.component').then((m) => m.CarrinhoComponent),
      },
      {
        path: '',
        loadComponent: () =>
          import('./features/catalogo/lista-produtos/lista-produtos').then((m) => m.ListaProdutos),
      },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'nao-encontrada' },
];