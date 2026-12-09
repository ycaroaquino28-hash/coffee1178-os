# Del Valle — preço autorizado em 09/12/2026

O proprietário solicitou alterar de R$ 7,00 para R$ 8,00. O catálogo compartilhado não possui nome com marca Del Valle; o único suco de R$ 7,00 é `Suco de Uva em Lata`, UUID `6f951d49-cab7-4382-ba98-000f345d0645`. Tial Kids é um item distinto e permanece R$ 4,50.

Atualizada apenas a coluna `products.price_cents` desse UUID, de 700 para 800, com condição no valor anterior. Nome, UUID, ativo, fotos e demais produtos preservados. Não foram alterados pedidos históricos, pagamentos, schema, RPCs, RLS ou código operacional.

Frontend atualizado nas abas Cafeteria e Coffee & House; snapshot, relatório e testes sincronizados. O teste mobile confirmou preço de R$ 8,00 no cartão e total de R$ 8,00 no carrinho em entrada QR simulada. Testes unitários passaram. Nenhum pedido real criado.

O site publicado ainda foi observado exibindo 700 centavos nas duas abas. Enquanto o Netlify bloquear a publicação por créditos excedidos, a comparação segura de preço do frontend antigo pode impedir novos pedidos desse suco via QR com "Preço em conferência". O OS usa o preço novo do catálogo. Não foi relaxada a proteção para aceitar cobrança diferente do valor exibido.
