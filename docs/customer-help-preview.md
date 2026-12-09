# Prévia — Posso ajudar?

Branch isolada: `cliente-autoatendimento-ajuda-preview`. Sem merge/publicação em produção.

O botão/painel é carregado pelo mesmo HTML do cardápio público e da entrada QR. Não modifica carrinho, pedidos, autenticação, preços, fotos ou banco. O painel é fechado inicialmente, não usa IA, não possui formulários, armazenamento, analytics ou chamadas de APIs. Não consulta pedidos, pagamentos ou admin.

O componente Tangerine Position de uiverse-astronaut foi adaptado com balão de conversa, espresso, cobre e creme. Formato pill, estrutura de ícone/texto/chevron e interações seguem o original. Licença MIT original preservada integralmente no CSS e em `licenses/uiverse-tangerine-position-MIT.txt`.

Dados: importa `menus` da mesma fonte visual, sem outra tabela de nomes/preços. Sem álcool usa apenas descrições que explicitam "sem álcool". Acompanhamentos lista itens de confeitaria/salgados já presentes na Cafeteria; não inventa ingredientes ou alegações de harmonização. A página pública não publica estoque em tempo real: a ajuda pede confirmação de disponibilidade à equipe. Não foram encontrados horários públicos cadastrados; o atalho informa essa ausência em vez de inventar horários. Os botões "Ver no cardápio" só navegam para o item, nunca adicionam/envia pedidos.

Posição: mede a barra inferior e a área visível, respeita safe-area e mantém separação vertical do carrinho. Painel não modal, sem backdrop que intercepte toques no carrinho. Fecha no X, Escape, clique externo ou abertura do carrinho, devolvendo foco quando apropriado. Elementos interativos têm altura mínima de 44px. Painel rola internamente em telas reduzidas; animações respeitam reduced-motion.

Verificação: `python tests/browser_customer_help.py` testa link público sem chamadas privadas/SDK/storage, três atalhos, preços alterados na fonte compartilhada, navegação até produto, abrir/fechar/Escape, preservação do carrinho e ausência de sobreposição em 320×568, 390×844, 844×390 e 320×360. SDK de pedidos inteiramente simulado. Chromium com viewport/toque mobile; não representa teste em aparelho físico. Suíte unitária existente também executada. Nenhum pedido real criado.

## Atualização aprovada: IA e animações visíveis no mobile

O usuário alterou o escopo e pediu IA real. Os três atalhos e o campo de pergunta passam a chamar `/.netlify/functions/menu-help` exclusivamente no deploy-preview. O endpoint não existe na publicação atual; o handler também rejeita contexto de produção. SDK oficial OpenAI 7.71.0 com lockfile e modelo `gpt-4.1-mini`, verificado no endpoint de provedores do Netlify em 09/12/2026. Credenciais do Netlify AI Gateway somente em runtime, fora do navegador. Consome créditos de IA da conta; não altera plano nem recarga automática.

Fonte única: o servidor importa o mesmo `customer-menu.mjs`. O modelo recebe só catálogo público e pergunta, sem sessão/QR, pedidos, pagamentos, operadores ou banco. Saída estruturada contém resposta e IDs validados; cartões recebem nomes e preços do catálogo compartilhado. Não existem ferramentas de ação para o modelo. Horários e estoque continuam desconhecidos e não devem ser inventados. Texto com preço monetário no corpo gerado é substituído por orientação aos cartões canônicos. Respostas usam `textContent`.

Perguntas limitadas a 400 caracteres, resposta limitada por tokens, timeout de 15s no SDK e 22s no navegador, sem retry automático. Rate limit Netlify de 6 solicitações/minuto por domínio/IP. Sem gravação de conversas, cookies do helper, analytics ou logs de conteúdo no código. O painel pede que não se informe dados pessoais; padrões de email, telefone e CPF são rejeitados antes da chamada ao modelo. Texto livre não consegue garantir detecção de todo dado pessoal (por exemplo, um nome isolado); não há campos de identificação. Perguntas são processadas pelo provedor de IA.

Medidas originais do Tangerine (56px, padding 24/22px, 20px no ícone) restauradas. Balão gira e o botão sobe sutilmente em um ciclo visível no mobile, com animação curta ao abrir. `prefers-reduced-motion` desativa movimento. MIT preservada. Testes locais cobrem animação, reduced-motion, chamadas dos atalhos/texto livre, erro/limite de frequência, segurança de entrada/saída, isolamento de produção e layout mobile/carrinho. Resposta real do provedor será conferida após deploy isolado.


Empacotamento isolado: o arquivo `package.json` da raiz do repositório já contém JavaScript inválido como JSON; permanece byte a byte intacto. `scripts/prepare-help-functions.mjs` gera o catálogo a partir da fonte canônica e copia somente a nova função/manifestos para `/tmp/coffee1178-help-preview-functions`, onde o SDK é instalado com lockfile. `scripts/bundle-help-function.mjs` empacota o SDK nessa área isolada e grava o módulo pronto em `.netlify/help-functions/menu-help.mjs`. O Netlify usa o empacotador `none`, sem atravessar os arquivos antigos do projeto. Não há tabela de preços manual no backend: o snapshot é recriado em cada build. `scripts/build-help-catalog.mjs` gera o mesmo módulo ignorado pelo Git para testes locais. O teste do handler executa essa geração automaticamente.


Validação hospedada em 09/12/2026: a função efetivamente publicada recebeu respostas reais da IA para Sem álcool, acompanhamento de café, horários e preço do Morango Tropical (cartão canônico R$ 14,90). Browser mobile verificou mudança de transform ao longo do tempo, reduced-motion, abertura/fechamento, ausência de acesso ao Supabase/provedor direto pelo navegador e ausência de erros JavaScript. Qualificadores não confirmados de estoque/preparo são substituídos por orientação factual. A resposta rola para a área visível após a pergunta, sem abrir o painel automaticamente. A produção permaneceu no deploy anterior e sem o helper.

## Publicação autorizada — tom editorial e curiosidades iniciais

O proprietário autorizou a publicação definitiva desta ajuda no cardápio existente. O handler aceita produção somente no Site ID `fdc1fbfe-1dd7-4ab6-9956-3bedf1ef3987`; outros sites de produção continuam rejeitados. Não há mudanças no app operacional ou no Supabase.

Primeiros dois perfis editoriais: Jamerson Pêssego & Lime e Croissant Canastra. Nomes, preços e descrições permanecem na fonte canônica. O modelo pode inserir `{{preco:UUID}}`; o servidor valida que o UUID pertence à seleção e substitui pelo valor em centavos do catálogo. Valores monetários literais gerados continuam rejeitados/substituídos. Evita mandar o cliente procurar um preço já conhecido. Sugestões de acompanhamento são opcionais, sem alegar harmonização comprovada.

Curiosidades são textos fixos revisados sobre whisky/cereais/maturação e sobre laminação do croissant, com referências públicas, guardados por UUID em `customer-help-editorial.mjs`. Não atribuem origem ou técnica não confirmada à receita da casa. Detalhes ficam recolhidos em "Uma curiosidade" e só abrem por ação do cliente. Não há geração livre de histórias pelo modelo.


### Escopo final autorizado

O proprietário ampliou a apresentação editorial para todos os produtos, exceto águas, sucos (incluindo Tial Kids), refrigerantes e ambas as tábuas. Cobertura atual: 38 produtos com curiosidade opcional, 8 exclusões explícitas. As exclusões permanecem normalmente no cardápio, sem bloco de curiosidade. Os textos tratam de ingredientes e técnicas; não inventam origem de receitas da casa, certificações, benefícios de saúde ou estoque.

O cliente não precisa ler a curiosidade para continuar: `details/summary` inicia fechado. Preços são derivados do catálogo tanto nos cartões quanto nos marcadores de texto. Sugestões de acompanhamento continuam opcionais. O SDK usa a configuração padrão do provedor quando presente; foi necessário um fallback explícito para o par do gateway já injetado, após constatar a ausência das variáveis específicas. Diagnósticos temporários removidos, nenhuma chave exposta.

### Horários públicos fornecidos pelo proprietário

Fonte única em `assets/customer-public-hours.mjs`: Cafeteria — quarta, quinta e sexta 15h às 20h; sábado 8h30 às 18h; domingo 8h30 às 13h45. Coffee & House — 1º sábado de cada mês, 16h às 22h30. Os horários são programações distintas; não se infere fechamento em segunda/terça nem se substitui automaticamente o horário regular de sábado pela edição mensal.

Mantém um painel de ajuda compartilhado. O atalho "Ver horários" exibe diretamente os dados públicos, com um cartão espresso/champanhe próprio para a edição mensal e o texto aprovado "ENTRE O CAFÉ E A NOITE". Não cria outro menu ou site. A fonte é compartilhada com o contexto de IA e com respostas estruturadas a perguntas explícitas sobre horários; essas respostas factuais não exigem credenciais nem consumo de modelo. Estoque continua sem informação pública em tempo real.

58 testes unitários e verificação mobile local passaram: horários exatos, distinção mensal, nenhuma inferência de dias não informados, disponibilidade dos horários sem créditos de IA, abrir/fechar e carrinho preservados. A captura `/workspace/coffee-help-hours-mobile.png` mostra o resultado. Hospedagem continua pendente da liberação de créditos do Netlify.
