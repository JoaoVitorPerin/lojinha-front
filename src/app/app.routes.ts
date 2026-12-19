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
        path: 'checkout',
        children: [
          {
            path: 'carrinho',
            loadComponent: () =>
              import('./features/checkout/carrinho/carrinho.component').then((m) => m.CarrinhoComponent),
          },
          {
            path: 'endereco',
            loadComponent: () =>
              import('./features/checkout/endereco/endereco.component').then((m) => m.EnderecoComponent),
          },
          {
            path: 'revisao',
            loadComponent: () =>
              import('./features/checkout/revisao/revisao.component').then((m) => m.RevisaoComponent),
          },
          {
            path: 'confirmacao/:pedidoId',
            loadComponent: () =>
              import('./features/checkout/confirmacao/confirmacao.component').then(
                (m) => m.ConfirmacaoComponent,
              ),
          },
        ],
      },
      {
        path: 'minha-conta/dados',
        loadComponent: () =>
          import('./features/minha-conta/dados/meus-dados.component').then(
            (m) => m.MeusDadosComponent,
          ),
      },
      {
        path: 'minha-conta/pedidos',
        loadComponent: () =>
          import('./features/minha-conta/pedidos/meus-pedidos.component').then(
            (m) => m.MeusPedidosComponent,
          ),
      },
      {
        path: 'minha-conta/enderecos',
        loadComponent: () =>
          import('./features/minha-conta/enderecos/meus-enderecos.component').then(
            (m) => m.MeusEnderecosComponent,
          ),
      },
      {
        path: 'minha-conta/avaliacoes',
        loadComponent: () =>
          import('./features/minha-conta/avaliacoes/avaliacoes.component').then(
            (m) => m.AvaliacoesComponent,
          ),
      },
      {
        path: 'minha-conta',
        loadComponent: () =>
          import('./features/minha-conta/minha-conta.component').then((m) => m.MinhaContaComponent),
      },
      {
        path: 'produto/:produtoId',
        loadComponent: () =>
          import('./features/produto/produto.component').then((m) => m.ProdutoComponent),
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