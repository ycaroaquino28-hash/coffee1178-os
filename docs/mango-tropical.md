# Mango Tropical — atualização autorizada

- Novo produto ativo no Supabase de produção utilizado pelo Coffee 1178 OS: `eb082b9d-1d25-4227-a64a-b43d04c014c5`.
- Categoria: COFFEE HOUSE • Drinks sem Álcool.
- Preço: R$ 15,90 (1590 centavos).
- Descrição: Manga, limão, leite condensado e gelo. Sem álcool.
- Apresentação: meia-lua de limão na borda e tira fina e curva de casca de manga.
- Foto própria: `assets/menu/mango-tropical.png`, derivada da apresentação aprovada, sem alterar o arquivo Berlin Mango.
- Nome, preço, categoria, disponibilidade, descrição, observação de apresentação e caminho da foto gravados em `public.products`; nenhuma alteração de schema, RPC, RLS, QR ou código operacional.
- O painel existente pode listar e editar nome/categoria/preço/disponibilidade após recarregar. Os campos de imagem/descrição continuam sem editor no painel, conforme limitação já informada.
- Berlin Mango permanece com vodka, R$ 23,90 e limão, sem hortelã. Demais produtos preservados.
- Fonte visual, mapeamento UUID, ajuda e relatório sincronizados: 52 produtos únicos conferidos.
- Testes Node e browser: modo público e QR simulado, fotos completas, três drinks em carrinho total R$ 54,70, quatro viewports móveis. Não foram criados pedidos reais nem escaneados QRs físicos.
- A presença no QR ao vivo depende da publicação Netlify; a conta apresentou bloqueio por créditos na publicação anterior. Não é necessário substituir os QR Codes.

## Story no Canva

Novo Story Mango Tropical (sem álcool), com receita sem vodka, limão e casca de manga; o Story Berlin Mango não foi modificado. A geração de layout no Canva foi recusada por falta de créditos de IA. A arte pronta foi então importada como PDF de uma página no Canva, conferida em 1080 × 1920. A composição importada é uma imagem única, sem camadas de texto separadas.

Canva design ID: DAHdzsM-nmY. Link: https://www.canva.com/d/_JN4Qh68f8vie15

Validação: 63 testes Node aprovados, testes mobile e regressão de fotos aprovados, build de funções concluído. Conferência SQL: zero alterações nos 51 produtos anteriores e zero nomes duplicados.

## Ajuste final da decoração

Hortelã retirada somente do Mango Tropical. Imagem e Story receberam casca de manga em tira curva junto ao limão. Preços, receitas e fotografia do Berlin Mango preservados. O conector Supabase retornou erro interno tanto na tentativa de atualizar preparation_note quanto na leitura de confirmação; resultado dessa escrita não confirmado. A alteração de apresentação no banco precisa ser verificada quando a conexão voltar. Nenhuma migration foi criada ou aplicada nesta correção.

Testes: 63 testes Node aprovados; browser_new_drinks.py e browser_complete_photos.py aprovados em Chromium mobile simulado, sem pedidos reais.
