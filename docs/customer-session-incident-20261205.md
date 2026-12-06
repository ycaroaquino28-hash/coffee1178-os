# Falha de envio por QR — diagnóstico e correção

## Evidência observada em produção

Janela consultada: 2026-12-05 03:00 UTC a 2026-12-06 03:00 UTC (dia 05 no horário de Brasília). Consultas aos logs foram somente de leitura, sem publicar dados pessoais.

- iPhones: 23 chamadas de get_customer_menu e 35 de get_customer_orders retornaram HTTP 401 / SQLSTATE 42501.
- O Postgres registrou literalmente “permission denied for function get_customer_menu” e “permission denied for function get_customer_orders”. Esse padrão é consistente com chamada na função pública sem o papel autenticado, não com falta de internet.
- A pré-validação do menu roda antes de create_customer_order; portanto, se ela é recusada, o pedido não chega a ser enviado. A UI anterior convertia erros desconhecidos de servidor em mensagem de conexão.
- Houve 8 chamadas bem-sucedidas a create_customer_order e 4 pedidos source=customer gravados na mesma janela, além de pedidos staff. A RPC mantém idempotência por sessão/chave; número de chamadas não equivale ao número de pedidos criados.
- Também houve erros legítimos de sessão encerrada/expirada e tentativa de QR de outra mesa. A correção não remove essas proteções.
- O catálogo atual de 46 produtos foi comparado por UUID/nome/preço, sem divergências.

## Correção no cliente

CustomerSessionRpc obtém a sessão anônima, confirma o mesmo auth.uid() e atribui Authorization: Bearer TOKEN_DO_USUÁRIO explicitamente em cada uma das quatro RPCs permitidas. A API key pública continua sendo apenas chave de projeto. O método setHeader foi verificado na versão efetivamente usada: Supabase JS 2.57.4 / PostgREST JS 1.21.4.

Token ausente/perto de expirar tenta renovar a sessão existente. HTTP 401/403 ou erro de autorização tenta uma única renovação e repete os mesmos argumentos. create_customer_order repete a mesma chave idempotente. Não se cria identidade nova automaticamente, não se muda a mesa, não se amplia permissão do anon, não se concede acesso a orders e não se coloca service_role no navegador.

Falha persistente oferece Revalidar sessão também dentro do carrinho móvel. A revalidação usa a mesma identidade e a associação já existente no servidor; não envia pedido automaticamente nem apaga carrinho/payload pendente. Uma sessão de mesa encerrada não é renovada implicitamente. Se existe confirmação pendente, não se oferece logout/nova visita que perderia a chave anterior.

As mensagens distinguem autenticação, sessão da mesa, armazenamento, regra comercial e falha de transporte. Erros de banco/permissão não são rotulados como falta de internet.

Banco, RPCs, RLS, schema, preços, produtos, fotos, tokens QR e código do Coffee 1178 OS NÃO foram alterados por esta correção.

## Verificação e limites

- Testes unitários de token explícito, expiração, renovação concorrente, retry limitado, mesma identidade/chave, bloqueio a operador ou mudança de uid, falha de transporte sem retry automático e mensagens.
- Chromium móvel com o SDK real importado do CDN fixado e HTTP Auth/RPC simulado: recusa 401/42501, recuperação, repetição do mesmo payload, somente um pedido simulado por chave, preservação da confirmação pendente e revalidação clicável dentro do carrinho.
- Regressões locais de QR/mesa, carrinho/observações, botão em mobile/paisagem/tela reduzida, catálogo e status usam mocks; nenhuma dessas rotinas criou pedidos em produção.
- Chromium com viewport e user agent de iPhone não é um iPhone físico nem Safari/WebKit. Falta observação do próximo atendimento real no aparelho afetado; não se afirma resolução de toda falha possível de operadora/rede.
- Publicação deve ser conferida na URL oficial, mantendo o redirecionamento antigo do Instagram e a configuração Supabase de produção.


## Mesa 03 — reentrada em 6 de dezembro

Consulta somente leitura confirmou QR ativo, sem expiração, e duas sessões revogadas no fechamento da mesa às 12:52 UTC. A visita encerrada continuava persistida no navegador; recarregar `/pedido` não deve reabrir uma visita sem o QR.

A releitura real do QR agora inicia uma nova identidade anônima somente se `start_customer_session` retornar `CUSTOMER_SESSION_INVALID`, após validar o token no servidor, e não houver envio pendente. A tentativa é limitada a uma reinicialização. QR inválido, mesa diferente (`CUSTOMER_TABLE_LOCKED`) ou aguardando pagamento não permitem essa recuperação. Nenhuma sessão revogada é reativada; não há mudanças no banco, RPCs, QR ou app operacional.

Testes com SDK real e HTTP simulado cobrem releitura, recarga sem token, confirmação pendente, QR inválido, mesa diferente e indisponível. Teste em aparelho físico com o QR impresso ainda depende da conferência no local.


### Visita encerrada em outra mesa

A mensagem seguinte (`CUSTOMER_TABLE_LOCKED`) revelou um segundo caminho: `start_session` valida o novo QR, mas verifica o vínculo a outra mesa antes de verificar a validade da visita antiga. A correção de mesma mesa não cobria esse caminho. Agora, quando existe QR recém-lido e não há envio pendente, o frontend consulta `start_customer_session(NULL)` com a identidade antiga. Somente a resposta explícita `CUSTOMER_SESSION_INVALID` autoriza iniciar uma nova identidade anônima e validar novamente o QR. Uma visita ativa, falha de rede, QR inválido ou mesa em fechamento não autorizam a recuperação.

Inspeção somente leitura de `close_table_with_payment` e do trigger `customer_table_lifecycle` confirmou que a confirmação do pagamento fecha os pedidos, deixa a mesa livre e revoga as sessões ao transitar para `free`. A regra já existe para todas as mesas. Consultar apenas o cardápio pode ter sessão válida e mesa `free`; isso não representa exclusividade nem impede outro cliente de abrir seu QR.

Testes com SDK real e respostas HTTP simuladas verificam recuperação na Mesa 03 e reentrada nas sete mesas, sem novos envios de pedidos. Não houve alteração em QR, funções, triggers, RLS, produtos ou aplicativo operacional; o teste físico com o QR colado permanece a confirmar no local.


### Mesa 05 — visita anterior que apenas consultou o cardápio

Relato seguinte confirmou `CUSTOMER_TABLE_LOCKED`. Inspeção somente leitura encontrou a Mesa 05 ocupada, QR ativo sem expiração, pedido `source=staff` em preparo e sessão de cliente sem pedidos. Nenhum pedido, conta ou sessão foi apagado ou alterado durante a investigação. Não é possível correlacionar o aparelho específico com os registros sem acesso ao seu navegador.

A recuperação passa a consultar `get_customer_orders` da identidade anterior quando essa visita ainda é válida. Somente uma resposta bem-sucedida e exatamente um array vazio autoriza iniciar visita distinta com o QR recém-lido. A sessão antiga nunca muda de mesa. Histórico com pedidos, resposta inválida, erro de serviço, token inválido e envio local pendente continuam impedindo a troca. Pedidos lançados pela equipe na mesa de destino não bloqueiam um cliente de entrar; não são reenviados nem alterados.

Testes do SDK real com HTTP simulado cobrem primeiro Mesa 05 e depois as sete mesas, visitas vazias, histórico indisponível/malformado, envio pendente e preservação dos pedidos existentes. Não houve mudanças em RPCs, schema, RLS, QR, preços ou aplicativo operacional. A confirmação no telefone e QR físicos continua pendente.
