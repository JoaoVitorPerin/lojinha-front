import { Produto } from '../../models/produto.model';

export function filtrarProdutos(produtos: Produto[], busca: string): Produto[] {
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  if (!termo) return produtos;

  return produtos.filter((produto) =>
    `${produto.nome} ${produto.descricao ?? ''}`.toLocaleLowerCase('pt-BR').includes(termo),
  );
}
