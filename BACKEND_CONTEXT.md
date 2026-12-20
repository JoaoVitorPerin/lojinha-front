# Contexto do frontend para o backend .NET

Este documento descreve o comportamento e o domínio observados no frontend Angular para servir de contexto à implementação de um backend .NET. Ele distingue o que existe hoje no frontend das sugestões de API: **os endpoints descritos aqui são uma proposta de contrato, não endpoints já implementados**.

## 1. Visão geral

- É uma loja virtual com múltiplos tenants. Cada loja possui slug, identidade visual, contato de WhatsApp, catálogo e banners próprios.
- O tenant é identificado pela primeira parte da rota: `/{lojaSlug}/...`.
- O frontend usa Angular standalone, signals, RxJS, PrimeNG e renderização com SSR/hidratação.
- Lojas, produtos e banners são mocks; perfil, carrinho, endereços, pedidos e avaliações ainda são mantidos no frontend. O cadastro e o login chamam os endpoints de autenticação.
- A interface está em português do Brasil. Valores monetários são representados em centavos inteiros e formatados como BRL.
- Não há pagamento online nem cálculo de frete no fluxo atual. A combinação de entrega e pagamento acontece com a loja pelo WhatsApp.

## 2. Tenants existentes nos mocks

| ID | Slug | Nome | WhatsApp |
|---|---|---|---|
| `1` | `padaria-do-ze` | Padaria do Zé | `5541992798645` |
| `2` | `moda-bella` | Moda Bella | `5541999990002` |

O modelo `Loja` contém:

- `id: string`
- `slug: string`
- `nome: string`
- `logoUrl?: string`
- `faviconUrl?: string`
- `whatsapp: string`
- `tema: { primaria: string; fundo: string; texto: string }`

O resolver procura a loja pelo slug. Slugs inválidos ou inexistentes vão para a rota de página não encontrada. Hoje a validação do slug aceita letras minúsculas, números e hífens, com até 40 caracteres.

### Regra essencial para o backend

Toda consulta e mutação de catálogo, conta, endereço, pedido e avaliação deve ser isolada pelo tenant. Resolver o slug para o `tenantId` no servidor e validar a associação de todos os recursos; não confiar em `tenantId`, preço ou `userId` enviados pelo browser.

## 3. Rotas do frontend

Todas as rotas abaixo são subordinadas ao slug do tenant:

| Rota | Tela |
|---|---|
| `/{lojaSlug}` | Início / catálogo |
| `/{lojaSlug}/produto/{produtoId}` | Detalhe do produto |
| `/{lojaSlug}/login` | Login |
| `/{lojaSlug}/cadastro` | Cadastro |
| `/{lojaSlug}/checkout/carrinho` | Carrinho |
| `/{lojaSlug}/checkout/endereco` | Endereço de entrega |
| `/{lojaSlug}/checkout/revisao` | Revisão do pedido |
| `/{lojaSlug}/checkout/confirmacao/{pedidoId}` | Confirmação e contato por WhatsApp |
| `/{lojaSlug}/minha-conta` | Resumo da conta |
| `/{lojaSlug}/minha-conta/dados` | Dados pessoais |
| `/{lojaSlug}/minha-conta/pedidos` | Histórico de pedidos |
| `/{lojaSlug}/minha-conta/enderecos` | Endereços salvos |
| `/{lojaSlug}/minha-conta/avaliacoes` | Avaliações pendentes |

O avanço do carrinho para o checkout exige uma sessão autenticada. Sem sessão, o frontend direciona para `/{lojaSlug}/login` e inclui `returnUrl=/{lojaSlug}/checkout/endereco`.

## 4. Modelos atuais

### Produto

```text
Produto
  id: string
  lojaId: string
  nome: string
  descricao?: string
  precoCentavos: number
  precoDescontoCentavos?: number
  imagemUrl?: string
  resumoAvaliacoes?: string
  avaliacoes?: AvaliacaoProduto[]
  ativo: boolean

AvaliacaoProduto
  id: string
  autor: string
  nota: number       // interface e validação: inteiro de 1 a 5
  data: string       // ISO date/time
  titulo: string
  comentario?: string
```

O catálogo filtra produtos ativos por `lojaId`. Um desconto só é considerado válido se for inteiro, não negativo e menor que o preço normal. O carrossel de ofertas mostra apenas produtos com desconto válido.

Mocks atuais: 9 produtos da Padaria do Zé e 10 produtos da Moda Bella. IDs são strings como `p1`–`p19`; preços são centavos inteiros.

### Banner

```text
Banner
  id: string
  lojaId: string
  titulo: string
  descricao: string
  imagemUrl: string
  textoAlternativo: string
```

Há 3 banners mockados por tenant. A listagem exibe 2,25 banners no desktop e uma fração menor em telas pequenas. Não existe gerenciamento de banners no frontend.

### Perfil de conta

```text
DadosConta
  nomeCompleto: string
  telefone: string
  receberOfertas: boolean
  cpfCnpj?: string
  email?: string
  codigoIndicacao?: string
```

Cadastro envia `name`, `cpf`, `email`, `phone` e `password` para `POST /api/tenants/{tenantSlug}/auth/register`. Login envia `email` e `password` para `POST /api/tenants/{tenantSlug}/auth/login`. O CPF é obrigatório na interface, validado no frontend e enviado somente com dígitos; confirmação de senha é validada no frontend e não é enviada. Cada loja possui contas independentes: o mesmo e-mail pode ser cadastrado com outra senha em outro tenant; e-mail e CPF são únicos dentro de cada loja.

Login/cadastro guardam access token, refresh token, validade e usuário em `sessionStorage` com chave por tenant. O interceptor envia `Authorization: {tokenType} {accessToken}` somente para chamadas da API daquele tenant. Ele renova o access token quando faltam até 30 segundos para expirar e também tenta renovar uma vez após resposta `401`. O refresh faz `POST /api/tenants/{tenantSlug}/auth/refresh` com `{ "refreshToken": "..." }`; o endpoint rotaciona o refresh token e retorna também o usuário atualizado. A senha não é persistida. `sessionStorage` é acessível por JavaScript; prefira cookies `HttpOnly`, `Secure`, `SameSite` se o backend puder ajustar o contrato.

O objeto `user` dentro da sessão `auth-session:{lojaSlug}` é a fonte dos dados básicos da conta. `DadosContaService` mapeia esse objeto para o modelo usado pelo frontend e grava edições de volta na sessão; não usa `localStorage` como fallback de perfil. Login ainda não carrega pedidos, endereços ou outros dados do backend.

### Endereço

```text
Endereco
  id: string
  identificacao: string
  cep: string
  logradouro: string
  numero: string
  complemento: string
  referencia: string
  bairro: string
  cidade: string
  uf: string
```

O formulário requer CEP, identificação, logradouro, número, bairro, cidade e UF. Complemento e referência são opcionais. O CEP é formatado como `00000-000`. Ao informar 8 dígitos, o frontend consulta `https://viacep.com.br/ws/{cep}/json/` e preenche endereço; falhas e CEPs não encontrados são comunicados ao usuário.

### Carrinho

```text
ItemCarrinho
  produtoId: string
  quantidade: number
  nome: string
  precoCentavos: number
  imagemUrl?: string
```

- O carrinho é separado por tenant no browser.
- Adicionar pela primeira vez inclui quantidade 1.
- Se o produto já estiver no carrinho, a inclusão não altera a quantidade; o usuário altera quantidade no carrinho.
- Quantidade máxima atual: 99. Quantidade abaixo de 1 remove o item.
- Preço, nome e imagem no carrinho são cópias do catálogo e **não são confiáveis para cálculo de pedido no servidor**.

### Pedido

```text
Pedido
  id: string
  lojaId: string
  lojaSlug: string
  lojaNome: string
  criadoEm: string
  status?: 'aguardando-whatsapp'
  itens: ItemCarrinho[]
  endereco: Endereco
  totalProdutosCentavos: number
```

O pedido atual não tem `customerId`, não guarda forma de pagamento nem frete. É registrado apenas quando o cliente confirma os itens e endereço na revisão. A confirmação gera um ID `PED-...`, salva o pedido localmente, limpa o carrinho após navegar para a confirmação e constrói uma mensagem de WhatsApp com pedido, itens, endereço e subtotal.

### Avaliação de comprador

```text
AvaliacaoComprador extends AvaliacaoProduto
  produtoId: string
  pedidoId: string
```

O frontend lista produtos comprados nos pedidos locais que ainda não têm avaliação salva. Permite nota de 1 a 5, título obrigatório (máx. 100 caracteres), comentário opcional (máx. 1000) e opção de autor anônimo. A avaliação fica vinculada a um pedido e produto. No armazenamento atual, só permite uma avaliação por produto por tenant.

## 5. Fluxos atuais

### Catálogo

1. Resolver carrega o tenant pelo slug e aplica nome, logo, favicon, WhatsApp e tema.
2. Produtos e banners são filtrados pelo ID da loja.
3. Busca de produtos compara termo com nome e descrição.
4. Os produtos são mocks estáticos; imagens são URLs externas de Unsplash.

### Conta e autenticação

1. O cadastro envia nome, CPF, telefone, e-mail e senha para `POST /api/tenants/{tenantSlug}/auth/register`. A URL base local atual é `http://localhost:5002/api`.
2. Login envia e-mail e senha para `POST /api/tenants/{tenantSlug}/auth/login`.
3. A API usa ASP.NET Core Identity e PostgreSQL. Ela cria um usuário distinto por tenant, sem migrar nem remover as contas/tabelas antigas do Supabase Auth. O cadastro entra na sessão imediatamente; não há confirmação de e-mail neste fluxo.
4. Cadastro/login guardam tokens em `sessionStorage` por tenant. Antes de uma chamada autenticada, o frontend renova o access token se estiver a até 30 segundos do vencimento; também tenta refresh uma vez após resposta `401`. O refresh envia `{ "refreshToken": "..." }` para `/auth/refresh` e recebe novos tokens e dados de `user`.
5. A URL base local atual é `http://localhost:5002/api`; configure uma base pública em produção e habilite CORS para a origem do frontend.
6. `Meus dados` lê e atualiza o objeto `user` dentro da sessão autenticada do tenant.
7. Pedidos, endereços e avaliações ainda são dados locais separados por slug; a existência do token não os migra automaticamente para o backend.

### Checkout

1. O cliente adiciona produtos ao carrinho, altera quantidades e escolhe endereço.
2. O endereço é selecionado como padrão para a compra.
3. A tela de revisão mostra itens, endereço e subtotal; não há frete/cupom funcional.
4. O cliente marca uma confirmação de revisão e finaliza.
5. O frontend registra um pedido local com status `aguardando-whatsapp`.
6. A confirmação prepara link `wa.me` para o número da loja.
7. Combinação de entrega, frete e pagamento é feita fora do sistema pelo WhatsApp.

## 6. Armazenamento local atual

Chaves conhecidas:

| Chave | Conteúdo |
|---|---|
| `carrinho:{lojaSlug}` | Itens do carrinho |
| `enderecos:{lojaSlug}` | `{ enderecos, selecionadoId }` |
| `pedido:{lojaSlug}:{pedidoId}` | Pedido |
| `avaliacoes:{lojaSlug}` | Avaliações feitas |
| `auth-session:{lojaSlug}` (`sessionStorage`) | Tokens e dados da conta dentro de `user` |

Esses dados são mocks/persistência local e não devem ser considerados confiáveis ou compartilhados entre dispositivos. A migração para API deve substituir esses serviços, mantendo os contratos visíveis aos componentes sempre que possível.

## 7. API .NET sugerida (contrato futuro)

Prefixo sugerido: `/api/tenants/{tenantSlug}`. O slug é resolvido para o tenant no backend. Os caminhos abaixo são propostas para orientar a integração com o frontend; podem ser ajustados conforme o padrão do backend.

### Loja e catálogo — público

```http
GET    /api/tenants/{tenantSlug}
GET    /api/tenants/{tenantSlug}/products
GET    /api/tenants/{tenantSlug}/products/{productId}
GET    /api/tenants/{tenantSlug}/banners
```

Requisitos:

- Retornar tema, nome, logo, favicon e contato público da loja.
- Retornar somente registros ativos, associados ao tenant.
- Não expor produtos de outro tenant mesmo que o ID seja conhecido.
- Retornar preço normal e promocional como inteiros de centavos.
- Avaliações públicas podem vir agregadas no detalhe/lista de produto; separar conteúdo moderado/oculto conforme necessidade.

### Autenticação e conta

```http
POST   /api/tenants/{tenantSlug}/auth/register        // integrado no frontend
POST   /api/tenants/{tenantSlug}/auth/login           // integrado no frontend
POST   /api/tenants/{tenantSlug}/auth/logout
POST   /api/tenants/{tenantSlug}/auth/refresh          // integrado; body: { refreshToken }
GET    /api/tenants/{tenantSlug}/me
PUT    /api/tenants/{tenantSlug}/me
```

O cadastro atual recebe nome, telefone, CPF, e-mail e senha; CPF pode ser opcional para clientes que chamem a API diretamente, mas a interface exige seu preenchimento. Login recebe e-mail e senha. Cadastro/login retornam `accessToken`, `refreshToken`, `expiresIn`, `tokenType`, `emailConfirmationRequired: false` e `user` (`id`, `email`, `name`, `phone`, `cpf`). E-mail e CPF são únicos por tenant, não globalmente.

Requisitos de segurança:

- A API usa ASP.NET Core Identity para armazenar hashes de senha; refresh tokens são rotacionados e guardados no banco somente como hash.
- Preferir cookie `HttpOnly`, `Secure`, `SameSite`. A implementação atual guarda access/refresh tokens em `sessionStorage` por compatibilidade com a resposta JSON; JavaScript pode acessá-los, então isso tem risco de exposição em caso de XSS.
- Aplicar rate limiting e respostas adequadas para credenciais inválidas; não revelar se e-mail existe.
- Derivar o usuário do principal autenticado, nunca de `userId` enviado pelo cliente.
- Verificar que sessão e usuário têm acesso ao tenant solicitado.
- Validar confirmação de senha apenas na camada de apresentação; backend sempre valida senha/política própria.
- O schema é criado pela migração `supabase/migrations/20261220180000_tenant_identity.sql` do projeto da API; ela não apaga as tabelas nem os dados antigos de Supabase Auth.
- A API requer `ConnectionStrings:AuthDatabase` e `Auth:Jwt:SigningKey` por .NET User Secrets ou variáveis de ambiente; não versionar esses valores. A chave JWT precisa ter pelo menos 32 bytes.

### Endereços

```http
GET     /api/tenants/{tenantSlug}/me/addresses
POST    /api/tenants/{tenantSlug}/me/addresses
PUT     /api/tenants/{tenantSlug}/me/addresses/{addressId}
DELETE  /api/tenants/{tenantSlug}/me/addresses/{addressId}
PUT     /api/tenants/{tenantSlug}/me/addresses/{addressId}/default
```

Endereços devem pertencer ao usuário autenticado e tenant correto. Validar CEP/UF e normalizar telefone/endereço no servidor. A integração ViaCEP pode continuar no frontend ou ser intermediada pelo backend; o conteúdo retornado deve ser tratado como sugestão, não como endereço já validado.

### Checkout e pedidos

```http
POST    /api/tenants/{tenantSlug}/orders
GET     /api/tenants/{tenantSlug}/me/orders
GET     /api/tenants/{tenantSlug}/me/orders/{orderId}
```

Corpo sugerido de criação:

```json
{
  "items": [
    { "productId": "p10", "quantity": 2 }
  ],
  "addressId": "address-id"
}
```

O cliente não deve enviar `unitPrice`, subtotal ou total como autoridade. O servidor deve:

1. Validar usuário autenticado, tenant, endereço e estado do catálogo.
2. Recarregar preço atual/desconto, verificar disponibilidade e limites de quantidade.
3. Calcular totais em centavos no servidor.
4. Persistir snapshot do nome/preço de cada item no momento da compra, endereço e dados mínimos da loja para histórico.
5. Criar pedido de forma idempotente para evitar duplicação em reenvio/timeouts.
6. Retornar ID, status, data, itens e total calculado.

Status atual do pedido é `aguardando-whatsapp`, pois a conclusão da venda é combinada fora da loja. O backend pode modelar estados explícitos como `aguardando_contato`, `confirmado`, `cancelado` ou equivalentes, desde que o frontend receba um status estável e documentado. Não marcar como pago sem integração de pagamento.

Para a confirmação WhatsApp, o backend pode devolver telefone/URL ou o frontend pode continuar usando o contato público da loja e o snapshot do pedido. Evitar confiar em valores do carrinho ao montar a mensagem.

### Cupons

Validação/aplicação de cupom ainda é placeholder. Se implementado:

```http
POST /api/tenants/{tenantSlug}/coupons/validate
```

O servidor deve validar validade, tenant, regras, limites e elegibilidade; não aceitar desconto calculado pelo browser.

### Avaliações

```http
GET    /api/tenants/{tenantSlug}/me/reviewable-products
POST   /api/tenants/{tenantSlug}/products/{productId}/reviews
GET    /api/tenants/{tenantSlug}/products/{productId}/reviews
```

No `POST`, derivar autor do usuário autenticado; validar que o pedido pertence ao usuário e contém o produto; validar nota, título e comentário; impedir duplicações conforme regra definida; incluir moderação se necessário. O modo anônimo deve ocultar o nome publicamente sem perder vínculo interno com o comprador.

## 8. Respostas, validação e compatibilidade

- Usar JSON em camelCase para manter compatibilidade simples com TypeScript, ou documentar uma estratégia de naming policy consistente.
- Datas como ISO 8601 em UTC.
- IDs podem ser string (UUID recomendado no backend); frontend deve tratar IDs como opacos.
- Dinheiro sempre em centavos inteiros (`long`/`Int64` no .NET), sem `float`/`double` para cálculos monetários.
- Usar `ProblemDetails`/RFC 7807 para erros de validação, autenticação, autorização e negócio.
- Preservar distinção entre `401` (não autenticado), `403` (sem acesso), `404` (recurso/tenant não encontrado), `409` (conflito/idempotência/duplicidade) e `422`/`400` (dados inválidos).
- Retornar mensagens de validação acionáveis; o frontend exibe mensagens de sistema em toast PrimeNG.

## 9. Checklist de integração do frontend

1. Trocar mocks em `TenantService`, `ProdutoService` e `BannerService` por `HttpClient`.
2. Configurar URL base da API por ambiente, sem credenciais ou tokens no código.
3. Implementar autenticação e validação da sessão no backend; o frontend considera autenticado somente quando há sessão de tenant.
4. Proteger rotas de checkout/conta no frontend para UX, mantendo autorização obrigatória no backend.
5. Sincronizar conta/endereço/pedidos/avaliações com o servidor; limpar ou migrar dados locais apenas com regra clara.
6. Recalcular preço e validar disponibilidade no servidor ao criar o pedido.
7. Manter carrinho por tenant/usuário como conveniência, nunca como fonte autoritativa.
8. Definir o que acontece com o `returnUrl` após autenticação bem-sucedida e validar que ele é uma rota local permitida para evitar open redirect.
9. Definir status de pedido, política de cancelamento, expiração e retries WhatsApp.
10. Configurar CORS, cookies/CSRF ou bearer tokens de forma compatível com o domínio e SSR.

## 10. Principais arquivos do frontend

- `src/app/app.routes.ts` — rotas e títulos.
- `src/app/core/tenant/tenant.service.ts` — dados mockados do tenant e aplicação do tema.
- `src/app/core/tenant/tenant.resolver.ts` — resolução do tenant a partir do slug.
- `src/app/models/` — modelos de loja, produto, banner, endereço, item de carrinho e pedido.
- `src/app/features/catalogo/produto.service.ts` — catálogo mockado.
- `src/app/features/catalogo/banner.service.ts` — banners mockados.
- `src/app/features/checkout/carrinho/carrinho.service.ts` — carrinho por tenant no `localStorage`.
- `src/app/features/checkout/endereco/endereco.service.ts` — endereços por tenant no `localStorage`.
- `src/app/features/checkout/pedido.service.ts` — registro/leitura/listagem local de pedidos.
- `src/app/features/minha-conta/dados-conta.service.ts` — mapeia dados da conta para o usuário dentro da sessão.
- `src/app/shared/avaliacao.service.ts` — avaliações locais.
- `src/app/features/autenticacao/autenticacao.component.ts` — formulários de login/cadastro integrados com `AuthService`.

