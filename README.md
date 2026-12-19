# Lojinha Front

Front-end de uma plataforma de e-commerce **multitenant** em que cada loja tem sua própria vitrine, e o pedido é fechado pelo WhatsApp. Não há pagamento online: o cliente monta o carrinho, confirma a compra, o pedido chega ao backoffice com status **pendente** e o vendedor é avisado no WhatsApp. O pagamento acontece fora do sistema, e o vendedor confirma o pedido no backoffice.

> Nome de trabalho. O nome definitivo da plataforma ainda está em definição.

## Sumário

- [Como funciona](#como-funciona)
- [Stack](#stack)
- [Pré-requisitos](#pré-requisitos)
- [Começando](#começando)
- [Scripts](#scripts)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Multitenancy](#multitenancy)
- [Licença do PrimeNG](#licença-do-primeng)
- [Segurança](#segurança)
- [Roadmap](#roadmap)

## Como funciona

```
Cliente monta o carrinho
        ↓
Confirma a compra
        ↓
Pedido é enviado ao backoffice (status: pendente)
        ↓
Vendedor é avisado no WhatsApp
        ↓
Pagamento acontece fora do sistema
        ↓
Vendedor confirma o pedido no backoffice (status alterado)
```

O WhatsApp é apenas um **canal de notificação**. A fonte da verdade do pedido é sempre o backoffice, e o total é sempre calculado no servidor.

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | [Angular](https://angular.dev) 22 (standalone components, signals) |
| Componentes de UI | [PrimeNG](https://primeng.org) com tema [Aura](https://primeng.org/theming) |
| Testes unitários | [Vitest](https://vitest.dev) |
| Renderização | SSR habilitado (prévia de links no WhatsApp e SEO) |

## Pré-requisitos

- **Node.js** em uma versão LTS compatível com o Angular 22 (confira os requisitos em [angular.dev](https://angular.dev/reference/versions))
- **npm** (já vem com o Node.js)
- **Angular CLI**: `npm install -g @angular/cli`

No Windows/PowerShell, se o `npm` for bloqueado por política de scripts:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Começando

```bash
# 1. Instalar as dependências
npm install

# 2. Subir o servidor de desenvolvimento
ng serve
```

Acesse `http://localhost:4200/` seguido do identificador de uma loja de exemplo:

| URL | Loja |
|---|---|
| `http://localhost:4200/padaria-do-ze` | Padaria do Zé (tema vermelho) |
| `http://localhost:4200/moda-bella` | Moda Bella (tema roxo) |

Qualquer outro identificador redireciona para a página de "loja não encontrada". Por enquanto os dados vêm de **mocks** dentro dos services; quando o backend existir, só a implementação deles muda.

## Scripts

| Comando | O que faz |
|---|---|
| `ng serve` | Servidor de desenvolvimento com recarga automática |
| `ng build` | Build de produção em `dist/` |
| `ng test` | Testes unitários com Vitest |
| `ng generate component <caminho>` | Gera um componente (ex.: `features/catalogo/lista-produtos/lista-produtos`) |

## Estrutura do projeto

```
src/app/
  core/
    tenant/         → TenantService e resolver (identificação e tema da loja)
  features/
    catalogo/       → lista e detalhe de produtos
    carrinho/       → estado e tela do carrinho
    checkout/       → confirmação do pedido
    nao-encontrada/ → página exibida para lojas inexistentes
  models/           → tipos do domínio (Loja, Produto, ItemCarrinho, Pedido)
```

As features são carregadas sob demanda (lazy loading) pelas rotas.

## Multitenancy

Cada loja é identificada pelo **primeiro segmento da URL** (`/:loja`).

- O `tenantResolver` carrega a loja pelo identificador antes de a página abrir. Se ela não existir, redireciona para `/nao-encontrada`.
- O `TenantService` guarda a loja atual em um signal e aplica o **tema** da loja (cores) por variáveis CSS (`--cor-primaria`, `--cor-fundo`, `--cor-texto`) e pela paleta do PrimeNG.
- O **carrinho é separado por loja**: cada uma usa sua própria chave no armazenamento do navegador (`carrinho:<slug>`).
- Identificadores e cores recebidos são validados antes de virar rota ou CSS.

A identificação por subdomínio (`minhaloja.seudominio.com`) é uma evolução prevista. A mudança fica restrita ao resolver, que passaria a extrair a loja do host.

## Licença do PrimeNG

A partir da **versão 22**, o PrimeNG usa a **PrimeUI License**. Sem uma chave configurada, o app registra um aviso no console e exibe o banner "Invalid PrimeUI License".

- A licença **Community** é gratuita para quem atende aos critérios de elegibilidade (confira os termos em [primeui.dev/licenses/community](https://primeui.dev/licenses/community)). Ela é anual e exige reconfirmação.
- A chave é configurada em `app.config.ts`, pela opção `license` do `providePrimeNG`.
- **Não faça commit da chave** em repositório público. Mantenha-a fora do código-fonte (arquivo ignorado pelo Git ou injetada no build).

## Segurança

Princípios adotados no front-end (e que o backend deve reforçar):

- O front envia ao backend **apenas `produtoId` e `quantidade`**. Preços, totais e descontos são sempre calculados no servidor.
- Valores monetários trafegam em **centavos (inteiros)**.
- Os dados lidos do `localStorage` são validados, e a quantidade por item é limitada.
- Campos de texto livre (nome, observação) devem ser sanitizados antes de montar qualquer mensagem de WhatsApp.
- O botão de confirmar deve ser desabilitado durante o envio, e o backend deve ser **idempotente** para evitar pedidos duplicados.
- O backoffice exige autenticação forte, controle de permissões por loja e transições de status validadas no servidor.

## Roadmap

- [x] Projeto Angular com SSR
- [x] Identificação da loja por caminho (`/:loja`)
- [x] Tema por loja (variáveis CSS e paleta do PrimeNG)
- [x] Instalação e configuração do PrimeNG
- [ ] Catálogo de produtos por loja
- [ ] Carrinho com persistência por loja
- [ ] Tela do carrinho (alterar quantidade, remover, total)
- [ ] Checkout com formulário e proteção contra clique duplo
- [ ] Tela de sucesso com aviso ao vendedor no WhatsApp
- [ ] Integração com a API do backoffice
- [ ] Meta tags Open Graph por loja e produto
- [ ] Fonte configurável por loja (lista fechada)
- [ ] Identificação por subdomínio
- [ ] Testes unitários dos services (carrinho e tenant)

## Recursos úteis

- [Angular CLI: visão geral e comandos](https://angular.dev/tools/cli)
- [Documentação do PrimeNG](https://primeng.org)
- [Vitest](https://vitest.dev)
