# Recuperação do visual aprovado — 2026-12-04

O proprietário confirmou que o visual definitivo é o editorial com vidro canelado vanilla na Cafeteria e âmbar no Coffee & House. A fonte recuperada foi `demo-cardapio-editorial-isolado-20261126`, commit `882d529848876fdcc2616f06d534f9371f6e6ae2`.

Somente a apresentação foi recuperada: regras editoriais CSS e os dois banners WebP originais, extraídos sem alterar seus bytes. Os banners antes estavam embutidos no HTML da demonstração; agora são assets locais. O HTML de produção recebe uma folha de estilo adicional, preservando seus IDs e contratos de eventos.

Não foram trazidos o catálogo da demo, sua configuração de staging, a tela de demonstração, horários comerciais ou regras de pedidos. Permanecem intactos o catálogo atual de 42 produtos, Morango Tropical, Tial Kids, Jamerson com a foto real, os preços G R$ 53,90/P R$ 35,90 e as tábuas sem fotos. Banco, RPCs, tokens QR e código do Coffee 1178 OS não foram alterados nesta recuperação.

Validação: 29 testes de unidade; teste visual Chromium em 320×568, 390×844, 844×390 e 1280×900; regressão de QR, carrinho/observações, envio idempotente e status com Supabase simulado; botão de envio acessível em telas pequenas, paisagem e com carrinho longo; fotos e banners carregados. Sem criação de pedidos reais durante os testes.
