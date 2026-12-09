# Prévia — Posso ajudar?

Branch isolada: `cliente-autoatendimento-ajuda-preview`. Sem merge/publicação em produção.

O botão/painel é carregado pelo mesmo HTML do cardápio público e da entrada QR. Não modifica carrinho, pedidos, autenticação, preços, fotos ou banco. O painel é fechado inicialmente, não usa IA, não possui formulários, armazenamento, analytics ou chamadas de APIs. Não consulta pedidos, pagamentos ou admin.

O componente Tangerine Position de uiverse-astronaut foi adaptado com balão de conversa, espresso, cobre e creme. Formato pill, estrutura de ícone/texto/chevron e interações seguem o original. Licença MIT original preservada integralmente no CSS e em `licenses/uiverse-tangerine-position-MIT.txt`.

Dados: importa `menus` da mesma fonte visual, sem outra tabela de nomes/preços. Sem álcool usa apenas descrições que explicitam "sem álcool". Acompanhamentos lista itens de confeitaria/salgados já presentes na Cafeteria; não inventa ingredientes ou alegações de harmonização. A página pública não publica estoque em tempo real: a ajuda pede confirmação de disponibilidade à equipe. Não foram encontrados horários públicos cadastrados; o atalho informa essa ausência em vez de inventar horários. Os botões "Ver no cardápio" só navegam para o item, nunca adicionam/envia pedidos.

Posição: mede a barra inferior e a área visível, respeita safe-area e mantém separação vertical do carrinho. Painel não modal, sem backdrop que intercepte toques no carrinho. Fecha no X, Escape, clique externo ou abertura do carrinho, devolvendo foco quando apropriado. Elementos interativos têm altura mínima de 44px. Painel rola internamente em telas reduzidas; animações respeitam reduced-motion.

Verificação: `python tests/browser_customer_help.py` testa link público sem chamadas privadas/SDK/storage, três atalhos, preços alterados na fonte compartilhada, navegação até produto, abrir/fechar/Escape, preservação do carrinho e ausência de sobreposição em 320×568, 390×844, 844×390 e 320×360. SDK de pedidos inteiramente simulado. Chromium com viewport/toque mobile; não representa teste em aparelho físico. Suíte unitária existente também executada. Nenhum pedido real criado.
