import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'master',
    renderMode: RenderMode.Client
  },
  {
    path: 'master/lojas/**',
    renderMode: RenderMode.Client
  },
  // A sessão do painel só existe no navegador; no servidor o guard sempre mandaria ao login.
  {
    path: ':loja/admin',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/avaliacoes',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/categorias',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/cupons',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/pagina-inicial',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/pedidos',
    renderMode: RenderMode.Client
  },
  {
    path: ':loja/admin/produtos',
    renderMode: RenderMode.Client
  },
  {
    path: '**',
    renderMode: RenderMode.Server
  }
];
