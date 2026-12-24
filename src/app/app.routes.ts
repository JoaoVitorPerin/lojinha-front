import { Routes } from '@angular/router';
import { adminGuard } from './core/auth/admin.guard';
import { masterGuard } from './core/auth/master.guard';
import { tenantResolver } from './core/tenant/tenant.resolver';

export const routes: Routes = [
  {
    path: 'nao-encontrada',
    title: 'Página não encontrada',
    loadComponent: () =>
      import('./features/nao-encontrada/nao-encontrada').then((m) => m.NaoEncontrada),
  },
  {
    path: 'loja-indisponivel',
    title: 'Loja indisponível',
    loadComponent: () =>
      import('./features/loja-indisponivel/loja-indisponivel.component').then(
        (m) => m.LojaIndisponivelComponent,
      ),
  },
  // Precisa vir antes de ':loja'. O banco impede que uma loja use estes endereços.
  {
    path: 'master/login',
    title: 'Administração da plataforma',
    loadComponent: () =>
      import('./features/master/login/master-login.component').then((m) => m.MasterLoginComponent),
  },
  {
    path: 'master',
    title: 'Administração da plataforma',
    canActivate: [masterGuard],
    loadComponent: () =>
      import('./features/master/layout/master-layout.component').then(
        (m) => m.MasterLayoutComponent,
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/master/master.component').then((m) => m.MasterComponent),
      },
      {
        path: 'lojas/nova',
        title: 'Nova loja',
        loadComponent: () =>
          import('./features/master/loja/nova-loja.component').then((m) => m.NovaLojaComponent),
      },
      {
        path: 'lojas/:id',
        title: 'Editar loja',
        loadComponent: () =>
          import('./features/master/loja/editar-loja.component').then(
            (m) => m.EditarLojaComponent,
          ),
      },
    ],
  },
  {
    path: ':loja',
    resolve: { tenant: tenantResolver },
    children: [
      {
        path: 'login',
        title: 'Entrar',
        data: { modo: 'login' },
        loadComponent: () =>
          import('./features/autenticacao/autenticacao.component').then(
            (m) => m.AutenticacaoComponent,
          ),
      },
      {
        path: 'cadastro',
        title: 'Criar conta',
        data: { modo: 'cadastro' },
        loadComponent: () =>
          import('./features/autenticacao/autenticacao.component').then(
            (m) => m.AutenticacaoComponent,
          ),
      },
      {
        path: 'admin/login',
        title: 'Entrar no painel',
        loadComponent: () =>
          import('./features/admin/login/admin-login.component').then((m) => m.AdminLoginComponent),
      },
      {
        path: 'admin',
        title: 'Painel da loja',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/layout/admin-layout.component').then(
            (m) => m.AdminLayoutComponent,
          ),
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./features/admin/admin.component').then((m) => m.AdminComponent),
          },
          {
            path: 'pedidos',
            title: 'Pedidos da loja',
            loadComponent: () =>
              import('./features/admin/pedidos/admin-pedidos.component').then(
                (m) => m.AdminPedidosComponent,
              ),
          },
          {
            path: 'avaliacoes',
            title: 'Avaliações da loja',
            loadComponent: () =>
              import('./features/admin/avaliacoes/admin-avaliacoes.component').then(
                (m) => m.AdminAvaliacoesComponent,
              ),
          },
          {
            path: 'categorias',
            title: 'Categorias da loja',
            loadComponent: () =>
              import('./features/admin/categorias/admin-categorias.component').then(
                (m) => m.AdminCategoriasComponent,
              ),
          },
          {
            path: 'cupons',
            title: 'Cupons da loja',
            loadComponent: () =>
              import('./features/admin/cupons/admin-cupons.component').then(
                (m) => m.AdminCuponsComponent,
              ),
          },
          {
            path: 'pagina-inicial',
            title: 'Página inicial da loja',
            loadComponent: () =>
              import('./features/admin/pagina-inicial/admin-pagina-inicial.component').then(
                (m) => m.AdminPaginaInicialComponent,
              ),
          },
          {
            path: 'produtos',
            title: 'Produtos da loja',
            loadComponent: () =>
              import('./features/admin/produtos/admin-produtos.component').then(
                (m) => m.AdminProdutosComponent,
              ),
          },
        ],
      },
      {
        path: 'checkout',
        children: [
          {
            path: 'carrinho',
            title: 'Carrinho',
            loadComponent: () =>
              import('./features/checkout/carrinho/carrinho.component').then((m) => m.CarrinhoComponent),
          },
          {
            path: 'endereco',
            title: 'Endereço de entrega',
            loadComponent: () =>
              import('./features/checkout/endereco/endereco.component').then((m) => m.EnderecoComponent),
          },
          {
            path: 'revisao',
            title: 'Revisão do pedido',
            loadComponent: () =>
              import('./features/checkout/revisao/revisao.component').then((m) => m.RevisaoComponent),
          },
          {
            path: 'confirmacao/:pedidoId',
            title: 'Confirmação do pedido',
            loadComponent: () =>
              import('./features/checkout/confirmacao/confirmacao.component').then(
                (m) => m.ConfirmacaoComponent,
              ),
          },
        ],
      },
      {
        path: 'minha-conta/dados',
        title: 'Meus dados',
        loadComponent: () =>
          import('./features/minha-conta/dados/meus-dados.component').then(
            (m) => m.MeusDadosComponent,
          ),
      },
      {
        path: 'minha-conta/pedidos',
        title: 'Meus pedidos',
        loadComponent: () =>
          import('./features/minha-conta/pedidos/meus-pedidos.component').then(
            (m) => m.MeusPedidosComponent,
          ),
      },
      {
        path: 'minha-conta/enderecos',
        title: 'Meus endereços',
        loadComponent: () =>
          import('./features/minha-conta/enderecos/meus-enderecos.component').then(
            (m) => m.MeusEnderecosComponent,
          ),
      },
      {
        path: 'minha-conta/avaliacoes',
        title: 'Minhas avaliações',
        loadComponent: () =>
          import('./features/minha-conta/avaliacoes/avaliacoes.component').then(
            (m) => m.AvaliacoesComponent,
          ),
      },
      {
        path: 'minha-conta',
        title: 'Minha conta',
        loadComponent: () =>
          import('./features/minha-conta/minha-conta.component').then((m) => m.MinhaContaComponent),
      },
      {
        path: 'busca',
        title: 'Busca',
        loadComponent: () =>
          import('./features/catalogo/busca/busca.component').then((m) => m.BuscaComponent),
      },
      {
        path: 'categoria/:categoriaSlug',
        title: 'Categoria',
        loadComponent: () =>
          import('./features/catalogo/categoria/categoria.component').then(
            (m) => m.CategoriaComponent,
          ),
      },
      {
        path: 'produto/:produtoId',
        title: 'Produto',
        loadComponent: () =>
          import('./features/produto/produto.component').then((m) => m.ProdutoComponent),
      },
      {
        path: '',
        title: 'Início',
        loadComponent: () =>
          import('./features/catalogo/lista-produtos/lista-produtos').then((m) => m.ListaProdutos),
      },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'nao-encontrada' },
];