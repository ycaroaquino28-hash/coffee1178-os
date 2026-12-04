# Chás separados e Gin Beefeater com Morango — 2026-12-04

O proprietário autorizou explicitamente as três mudanças no cadastro de produção após preparar e revisar a proposta. Aplicados e relidos em public.products:

- Chá de Erva-doce: UUID dfcfa6f2-3cc4-42a0-a254-38c26b8f86c1 preservado; nome anterior Chá; preço preservado de 590 centavos.
- Chá de Erva-cidreira: novo UUID 9da87a77-8e24-4c74-9314-47b9a32edc7e, 590 centavos.
- Gin Beefeater com Morango: novo UUID add78d8f-6844-41f0-8779-8edc396b2035, 2590 centavos, categoria de drinks alcoólicos.

O snapshot de teste foi substituído pela consulta real dos 46 produtos, depois das alterações. A reconciliação compara todos os nomes e preços por UUID. Não foram alterados schema, RLS, RPCs, pedidos, sessões ou tokens.

As imagens dos chás foram editadas com sachê dentro da xícara, sem ramos sobre a mesa e com infusão de cidreira um pouco mais clara. O gin foi montado a partir da referência fornecida pelo proprietário, com garrafa Beefeater e o cenário da foto do Jamerson. São montagens autorizadas, não novas fotografias realizadas na cafeteria. O código operacional permanece intacto, utilizando o mesmo cadastro products.

A revisão automática inicialmente bloqueou a operação por causa da regra antiga; a alteração só foi aplicada depois da nova autorização específica. Testes de carrinho/QR usam RPCs locais simuladas e não criam pedidos reais.
