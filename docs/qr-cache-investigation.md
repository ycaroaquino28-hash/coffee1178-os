# Verificação de QR e conteúdo — 2026-12-04

- Produção: coffee1178-autoatendimento.netlify.app, branch cliente-autoatendimento-production. O catálogo atual contém 42 produtos e coincide com o banco operacional consultado somente em leitura.
- As sete mesas têm um token ativo cada. Nenhum token foi alterado, revogado ou reemitido. O banco armazena hashes; esses hashes não permitem recuperar a URL portadora impressa.
- O gerador de QR está no repositório, mas seus arquivos privados de impressão não foram encontrados neste workspace. Encontrou-se no Drive um PDF de QR de outubro que aponta para outro PDF no próprio Drive. Isso NÃO prova que seja o código físico que gerou a ocorrência relatada.
- O domínio antigo cardapiocoffee1178.netlify.app serve outro conteúdo; o antigo nome coffee1178-autoatendimento-preview.netlify.app retorna 404. Nenhum deles foi redirecionado sem evidência do endereço impresso.
- Moranguete Tropical continua sendo o nome no catálogo operacional. As fotos existentes das tábuas continuam nas associações previamente publicadas. Novo nome/fotografias aguardam identificação pelo proprietário.

## Mitigação publicada

O site do cliente herdou um service worker da antiga casca operacional, com fallback para conteúdo offline. O worker da raiz é aposentado: remove somente os caches com prefixo coffee1178-stable-, cancela sua própria inscrição e não intercepta requisições. O frontend solicita atualização apenas do worker exato /service-worker.js com escopo raiz. Autenticação, tokens, pedidos e localStorage permanecem intactos. O worker separado de /operacional-staging/ e o Coffee 1178 OS em outro domínio não foram modificados.

Isso reduz a possibilidade de exibir conteúdo offline antigo no domínio atual. Não constitui confirmação da causa do incidente, nem altera URLs gravadas em QR Codes que apontem para outro domínio, PDF ou deploy fixo.

## Verificação

- 26 testes de unidade existentes aprovados.
- Teste Chromium com worker antigo instalado: inscrição raiz e cache legado removidos; autenticação, pedido pendente, outro cache e worker de outro escopo preservados.
- Regressão da entrada pública e sessão de mesa executada com RPCs simuladas, sem criar pedidos reais.
