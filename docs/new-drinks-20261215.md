# Novos drinks — 15/12/2026

## Cadastros compartilhados com Coffee 1178 OS

| Produto | UUID | Categoria | Preço | Ativo |
|---|---|---|---:|---|
| Espresso Tônica | 0f4b73f3-55d2-415b-9de8-0074c9fca3d1 | COFFEE HOUSE • Drinks sem Álcool | R$ 14,90 | Sim |
| Berlin Mango | 2fca5724-f3bf-429e-9cf4-7639b49cafd4 | COFFEE HOUSE • Drinks Alcoólicos | R$ 23,90 | Sim |

Berlin Mango contém vodka. O proprietário confirmou que a versão sem vodka será um produto separado, ainda aguardando nome e preço; não foi criada duplicação.

## Metadados aprovados

Migration `supabase/migrations/20261215_product_public_details.sql` aplicada após aprovação expressa do proprietário: três campos opcionais `description`, `preparation_note`, `image_path` em `public.products`, preenchidos somente nos dois produtos novos. Nenhuma RPC, grant, política RLS ou fluxo operacional foi modificado. As imagens são arquivos públicos do próprio site; o banco guarda seu caminho, não os bytes da imagem.

O frontend mantém a arquitetura existente, com apresentação em `customer-menu.mjs` e os caminhos correspondentes ao banco. O painel operacional existente consegue listar e editar nome, categoria, preço e disponibilidade dos novos produtos após recarregar. Ele ainda não possui interface para editar fotos/descrições; essa limitação foi informada e aceita antes da extensão do banco. Não foi criado operador nem usada sessão administrativa real para fazer testes de escrita.

Comparação no banco com o snapshot anterior: zero diferenças nos seis campos originais dos 49 produtos antigos, zero nomes duplicados e zero metadados preenchidos nos produtos antigos. Reconciliação: 51 produtos únicos, 51 iguais.

## Fotos e Stories

- `assets/menu/espresso-tonica.png`: fotografia editorial, espresso em camadas sobre tônica e gelo.
- `assets/menu/berlin-mango.png`: copo cilíndrico baseado na proporção do Morango Tropical, bebida cremosa amarela e meia-lua de limão na borda, conforme correção do proprietário.
- `artwork/drinks-20261215/*-story.png`: duas artes de 1080 × 1920 px, vidro canelado vanilla/âmbar, assinatura em três linhas e textos solicitados, sem preços ou palavras extras.
- Fotografias são montagens ilustrativas geradas a pedido do proprietário. Foto e cadastro do Morango Tropical preservados.

## Validação

- Build das funções de ajuda concluído com as dependências fixadas, usando cache temporário do npm; nenhuma dependência foi alterada.
- 62 testes Node aprovados: carrinho, segurança de sessão, preços, idempotência, acompanhamento e ajuda; inclui filtro que permite Espresso Tônica e rejeita Berlin Mango quando a pergunta pede bebida sem álcool.
- `tests/browser_new_drinks.py`: Chromium simulando celular em 320×568, 390×844, 844×390 e 320×360, modo público e entrada QR simulada. Fotos completas sem distorção, sem duplicações, preços 14,90/23,90, detalhes de preparo, total 38,80, observação e envio mock com UUIDs corretos. Em tela reduzida, o botão é acessível pela rolagem natural do carrinho.
- `tests/browser_complete_photos.py`: regressão de fotos, produtos anteriores e carrinho aprovada.
- `tests/browser_customer_help.py`: regressão do painel, animação, atalhos e acesso ao carrinho aprovada.
- `assets/app.js` operacional, autenticação, tokens QR e lógica de criação de pedidos não alterados.
- Nenhum pedido real criado; nenhum QR impresso foi escaneado fisicamente. Testes de navegador usam SDK mock, não comprovam publicação ao vivo.

## Publicação

O projeto Netlify existente permanece `coffee1178-autoatendimento`, site ID `fdc1fbfe-1dd7-4ab6-9956-3bedf1ef3987`, branch `cliente-autoatendimento-production` e Supabase `vljmywnyzgbssqeyxtbq`. A conta apresentou bloqueio `Skipped due to account credit usage exceeded`. A presença no QR ao vivo depende de um deploy pronto, não apenas do cadastro no banco. Não é necessário substituir os QR Codes para uma atualização dos arquivos no mesmo endereço.
