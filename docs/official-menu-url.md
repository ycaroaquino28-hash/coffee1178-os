# Endereço único do cardápio — 2026-12-04

Endereço público oficial: https://coffee1178-autoatendimento.netlify.app/
Entrada por mesa: /pedido?t=TOKEN_VALIDADO. Os códigos e hashes existentes não foram alterados.

A bio do Instagram usava deploy-preview-2, que continha um catálogo de demonstração diferente. A PR #2 NÃO foi mesclada. Somente as duas configurações Netlify (raiz e diretório de publicação) da branch antiga foram alteradas para encaminhar o antigo cardápio ao oficial via HTTP 302, preservando caminho e parâmetros. A rota operacional-staging permanece com suas regras específicas anteriores.

O app operacional consulta public.products. Chá foi criado nesse cadastro com UUID dfcfa6f2-3cc4-42a0-a254-38c26b8f86c1, preço 590 centavos e categoria de bebidas quentes. O snapshot do frontend foi conferido com os 44 produtos atuais. A diferença encontrada no Gin Rickey foi sincronizada com o banco atual (2390 centavos), sem alterar esse registro no banco.

O frontend possui um catálogo visual estático: nomes/preços/imagens NÃO se sincronizam sozinhos com alterações futuras feitas no app. Toda atualização comercial deve consultar o banco e atualizar o snapshot, preservando UUIDs e executando o relatório de reconciliação antes da publicação. O cálculo e a validação dos pedidos continuam no servidor. O app operacional atual não tem colunas de descrição/foto em products; sua paridade comercial é de nome, preço, disponibilidade e ID, enquanto fotos e descrições são apresentação do site.

Verificar o redirecionamento do endereço antigo, a preservação de parâmetros da rota de mesa, Chá a R$ 5,90 nos modos público/QR, e ausência de divergências entre os 44 produtos. Não gerar pedidos reais como teste.
