# Relatório consolidado de design: Layne Personalizados (loja + painel)

Data da consolidação: 25/11/2026. Base: 27 relatórios (3 skills x 9 telas), todos lidos por inteiro; nenhum estava truncado ou ausente. Direção de arte de referência: "gráfica premium" (marcas de corte/registro, retícula, rosa da marca), mobile-first, pt-BR.

Convenções deste documento:
- **C** = relatório `critique-*`, **A** = `audit-*`, **Ap** = `apple-*`. Ex.: "(C, A, Ap)" = os três apontaram.
- `arquivo:linha` vem sempre dos relatórios. Os arquivos estavam sendo editados por outros processos durante as revisões, então as linhas podem ter se deslocado (ex.: o mesmo achado dos chips de categoria aparece em `CatalogoPage.tsx:160-180` no C e em `:189-199` no A). Confirmar a linha antes de editar.
- **[inferência]** marca o que é conclusão minha, não afirmação de um relatório.
- Severidade consolidada (minha régua, ver seção 6): P0 = bloqueia lançamento ou engana o cliente; P1 = quebra a tarefa/confiança ou afeta o mobile-first da loja; P2 = atrito real; P3 = polimento.
- Nenhum arquivo do projeto e nenhum banco foram alterados nesta consolidação. Este é o único arquivo criado.

---

## 1. Resumo executivo

### 1.1 Nota por tela e geral

Escalas originais diferem (C: /10 ou Nielsen /40; A: /20; Ap: qualitativo). A conversão para /10 é minha: A = nota/2; Nielsen = nota/4; Ap "Good" = 7,5, "Needs work" = 5,5 [inferência de conversão, só para comparar].

| Tela | Rota | Nota /10 (média) | Leitura |
|---|---|---|---|
| Catálogo | `/catalogo` | **7,5** | Melhor tela. Direção de arte autoral; falha em chips vazios e alvos de toque. |
| Produto + editor 2D | `/produto/:id` | **6,5** | Identidade boa, mas a prévia some no mobile e o editor não tem manipulação direta. |
| Carrinho + checkout | `/carrinho` | **7,2** | Formulário sólido; erra no que importa: Pix "pago" sem cobrança, cartão sem saída, total sem frete, arte do cliente invisível. |
| Acompanhamento do pedido | `/pedido/:token` | **5,0** | Pior tela. Recibo seco, quebra em um status, confunde erro de rede com "não encontrado". |
| Login admin | `/admin/login` | **7,2** | Conceito certo ("marcas de registro", "Entrar na produção"); adereços demais e link morto. |
| Admin: Visão geral | `/admin` | **7,0** | Boa base e acessível; template de dashboard SaaS (KPIs de pastilha), "Sair" enganoso. |
| Admin: Pedidos | `/admin/pedidos` | **6,5** | Master-detail certo; download da arte desligado, lista pobre, ação irreversível. |
| Admin: Fila de produção | `/admin/producao` | **6,3** | Idem; só revisada por código. |
| Telas de estado (404 e "Em construção") | `*`, `/admin/*` | **6,5** | 404 tem personalidade; "Em construção" é genérico e 8 de 11 itens do menu caem nele. |
| **Geral** | | **6,6 / 10** | "Bom na base, não pronto para lançar". |

Matriz completa por skill na seção 3.

### 1.2 Os 10 maiores achados

1. **Pix grava o pedido como PAGO sem cobrança e o cartão é um beco sem saída com selo verde de sucesso** (carrinho). Quebra a regra do CLAUDE.md ("pedido só entra na fila quando pago, via webhook"). `enviarPedido.ts:6-12`, `CarrinhoPage.tsx:132-154`. (C P0, A P1, Ap indireto no rótulo "pagar com cartão"). Decisão do Gabriel, seção 7.
2. **Página pública do pedido quebra com `AGUARDANDO_APROVACAO` (h1 vazio), trata erro de rede como "Pedido não encontrado" e não tem linha do tempo.** `PedidoPage.tsx:12,22-27,45`. (C P0, Ap Critical; A viu só a parte do erro de rede).
3. **Mobile: a prévia da caneca some enquanto o cliente edita** e o modo Livre não tem arrastar/redimensionar/girar sobre o produto, que é requisito da v1. `ProdutoPage.module.css:138-146 / 547-553`, `PersonalizarProduto.tsx:569,599`. (C P0, Ap Critical/High).
4. **A arte do cliente não aparece em lugar nenhum fora do editor**: sacola e resumo usam foto genérica, página pública sem miniatura, ficha do admin com ícone, "Baixar arte HD" sempre desabilitado. (C, A, Ap em 4 telas). É o coração do produto.
5. **Avançar status é um clique irreversível que dispara e-mail ao cliente** (Pedidos e Fila). `FichaPedido.tsx:157-169`, `FichaProducao.tsx:161-164`. Convergência 6/6.
6. **Alvos de toque abaixo de 44px na loja mobile-first** (swatches 32px, logo 34px, abas e bolinhas do produto 30px, link do nome 19px). ~14 relatórios.
7. **"Sair" do menu lateral do admin não desloga** (vai para `/catalogo` mantendo a sessão), e existe um segundo "Sair" que desloga. `NavAdmin.tsx:97-102`. 5 relatórios, em 3 telas.
8. **Navegação do admin só com ícones, e 8 de 11 itens levam a "em construção"** (inclui Produtos, Estoque e Templates, que são v1). `NavAdmin.module.css:38-47`, `navegacao.ts:50-53`. 6 relatórios.
9. **Rosa com vários significados e rosa de marca como fundo de texto branco (4,0:1)**: marca, ação, foco, seleção, "Em produção", faturamento, atraso. `ProdutoPage.module.css:448`, `NavAdmin.module.css:142-151`. O DESIGN.md já proíbe o segundo. 8+ relatórios.
10. **Aprovação de arte pelo cliente (decidida no CLAUDE.md) não existe ponta a ponta**: sem toggle no produto, sem escolha visível na sacola, sem ação do cliente na página pública, sem "enviar prova" na fila. (C em 4 telas).

Menções honrosas: `GET /api/auth/me` devolve 401 em toda página pública (12 relatórios); lista de pedidos limitada a 100 sem aviso; "Esqueci a senha" é link morto (3/3); `statusPedido` duplicado em 3 lugares.

### 1.3 Veredito

**Não está pronto para lançar, mas está perto na loja e longe no pós-compra.**
- **Loja (catálogo, produto, carrinho):** baixo nível de UI slop. Marcas de corte, retícula, caneca com área tracejada, preço com "R$" menor e o fio de tinta do checkout são identidade própria, não template. Os bloqueios são de produto e honestidade de estado (Pix/cartão, prévia mobile, total sem frete), não de estética.
- **Pós-compra (pedido público):** o ponto mais fraco. É "slop por omissão": nenhuma linha do tempo, nenhum caminho de suporte, quebra com um status que o backend já emite.
- **Painel:** mistura de bom (master-detail, URL como estado, botão com nome de tarefa) e genérico (KPIs de pastilha, rosca, pílulas, cartões brancos idênticos). Falta o ponto de vista "ordem de serviço de gráfica" que a loja já tem. Parte das telas (Fila, Pedidos) foi avaliada só por código.
- **Risco de prazo [inferência]:** o CLAUDE.md registra prazo de entrega "10dez"; Produtos, Estoque, Templates e importação CSV/XLSX (todos v1) ainda aparecem como "em construção". Isso pesa mais do que qualquer item visual.

---

## 2. Metodologia e limites

### 2.1 O que foi visto no navegador x só por código

B = navegador real (playwright-cli), 1440 e 390; C* = só código.

| Tela | critique | audit | apple | Observações |
|---|---|---|---|---|
| Catálogo | B | B (320 a 1920, Tab, hover, contraste computado) | B (hover só pelo CSS; foco preso/Esc do dialog não verificados) | Cobertura boa. |
| Produto + editor | B (Fácil 3 passos, Livre, upload válido/pequeno/.txt, adicionar) | B parcial | B parcial | A: não cobriu passos 2-3 do Fácil, 360°, frente/verso, tour, adicionar. Ap: não cobriu upload, validação de resolução, HD/R2, fundo, tour, frente/verso, pinça em dispositivo real. |
| Carrinho + checkout | B | B | B | Nenhum relatório enviou pedido (gravaria no banco). Cartão executado só no C; Ap leu no código. Pix finalizado: só código. Backend não auditado. |
| Pedido `/pedido/:token` | B com **API mockada** (`playwright-cli route`, backend dava 502) | B com API mockada | B com API mockada | Só token inválido é real. Ap não capturou `AGUARDANDO_APROVACAO` nem "carregando". C avisa que PRONTO/ENTREGUE podem ter terminado em background. |
| Login | B | B | B (carregando simulado atrasando a rota) | Sucesso real de login não coberto pelo A; leitor de tela real não coberto. |
| Admin: Visão geral | B logado (credencial dev) | **C*** (backend fora do ar, sem playwright-cli) | B logado | O A é inferência de código; os pontos de comportamento visual dele estão "a confirmar". |
| Admin: Pedidos | **C*** | B logado (6 pedidos LAY-1 a LAY-6) | **C*** | Só o A viu a tela; C e Ap não renderizaram nada. |
| Admin: Fila de produção | **C*** | **C*** | **C*** | **Nenhum relatório viu esta tela renderizada.** |
| Estados | 404 em B; "Em construção" C* | B (404 e Em construção, login admin ok) | 404 via capturas de outro agente; Em construção C* | O A é o único com "Em construção" renderizado. |

O backend oscilou entre os agentes (fora do ar para uns, no ar para outros). Quem conseguiu logar usou as credenciais de dev do `backend/.env`. Isso significa que a verificação da Fila e de Pedidos é viável agora.

### 2.2 Skills `critique` e `audit`

Ambas são atalhos para `$impeccable`, skill que **não existe** na instalação. Os agentes aplicaram o método à mão (heurísticas de Nielsen, hierarquia, carga cognitiva, a11y, theming, responsivo, anti-padrões) contra o DESIGN.md e o CLAUDE.md. Consequências:
- Não houve detector automático de anti-padrões; "slop" é julgamento.
- As escalas de nota não são comparáveis entre skills (ver 1.1).
- A skill `apple-design` existe e foi aplicada com HIG como princípio (não como convenção Apple, por ser web).

### 2.3 Ruído de ambiente a ignorar

- Tela branca transitória "App.tsx não exporta default" (Vite/HMR com arquivo em edição) apareceu em quase todos os relatórios. Reload resolveu; não é bug do código.
- Edição concorrente: `LoginPage.tsx` perdeu o rótulo "PAINEL / LOGIN" no meio da revisão (o CSS `.rotulo`, `LoginPage.module.css:83-88`, ficou órfão); linhas variam entre relatórios.
- A pasta/sessão do playwright-cli parece ter sido compartilhada entre agentes (o relatório A de Pedidos avisa que apareceram dados que não eram dele; conferiu em arquivos próprios).
- Números de performance (requisições, KB, FCP) são do dev server Vite: não representam produção. Nenhum Lighthouse foi rodado.

### 2.4 Fora de escopo

- Protótipos `/catalogo/v1` a `/catalogo/v5` e `/propostas` (só citados como peso no bundle e indexação).
- `ProdutoProntoPage` (produto não personalizável): **não avaliada**. Segundo o Ap, `PRODUTOS` filtra `SOMENTE_PERSONALIZAVEIS` (`produtos.ts:291`), então `/produto/carregador-turbo-20w` dá 404; a página é inalcançável hoje.
- Telas do admin que são só "em construção": Produtos, Estoque, Templates, Clientes, Frete, Pagamentos, E-mails, Configurações.
- Backend, banco e e-mails transacionais (templates de e-mail não foram revisados).

### 2.5 DESIGN.md é um seed desatualizado

O próprio arquivo diz "SEED derivado da logo antes da implementação" e descreve a norte-estrela "A Gota de Tinta" (pílulas, cantos generosos, caixa-alta em rótulos, selos amarelo/roxo, preço em rosa). O código evoluiu para "gráfica premium" (login com cantos 0, marcas de corte). Várias recomendações dos relatórios **contradizem o DESIGN.md**; isso aparece como divergência na seção 4.2 e como decisão na seção 7.

---

## 3. Matriz de notas: tela x skill

Notas originais entre parênteses; normalizadas /10 (conversão minha) fora.

| Tela | critique | audit | apple | Média /10 |
|---|---|---|---|---|
| Catálogo | 7,5/10 | 15/20 (7,5) | Good (7,5) | **7,5** |
| Produto + editor | 6,5/10 | 15/20 (7,5) | Needs work (5,5) | **6,5** |
| Carrinho + checkout | 6,6/10 | 15/20 (7,5) | Good (7,5) | **7,2** |
| Pedido público | 4/10 (Nielsen ~19/40) | 11/20 (5,5) | Needs work (5,5) | **5,0** |
| Login admin | 7/10 (Nielsen 31/40) | 14/20 (7,0) | Good (7,5) | **7,2** |
| Visão geral | 7,0/10 | 15/20 (7,5) | Good desktop / Needs work mobile (6,5) | **7,0** |
| Admin Pedidos | 7,5/10 (código) | 13/20 (6,5) | Needs work (5,5) (código) | **6,5** |
| Fila de produção | 27/40 (6,8) (código) | 13/20 (6,5) (código) | Needs work (5,5) (código) | **6,3** |
| Estados | 404 7 / Em construção 5 (6,0) | 14/20 (7,0) | 404 Good / Admin Needs work (6,5) | **6,5** |
| **Média por skill** | 6,4 | 6,9 | 6,2 | **6,6** |

Dimensões do audit (0-4), úteis para ver onde dói:

| Tela | A11y | Perf | Theming | Responsivo | Anti-patterns |
|---|---|---|---|---|---|
| Catálogo | 3 | 3 | 3 | 3 | 3 |
| Produto | 3 | 3 | 4 | 3 | 2 |
| Carrinho | 3 | 3 | 3 | 4 | 2 |
| Pedido | 2 | 3 | 3 | 3 | **0** |
| Login | 3 | 3 | 2 | 3 | 3 |
| Visão geral (código) | 3 | 3 | 2 | 3 | 4 |
| Admin Pedidos | 3 | 2 | 2 | 3 | 3 |
| Fila (código) | 2 | 3 | 2 | 3 | 3 |
| Estados | 3 | 4 | 2 | 2 | 3 |

Leitura: **Theming** é a coluna mais fraca (admin/login com cores e px soltos, sem dark mode); **Anti-patterns** só cai forte em Pedido (omissão) e em Produto/Carrinho (por problemas de honestidade, não de estética). A nota 4/4 de anti-patterns na Visão geral é contestada (D3, seção 4.2).

---

## 4. Problemas transversais (sistema)

Cada item: onde ocorre, severidade consolidada, convergência (quantos dos 27 relatórios apontaram) e correção. Divergências em 4.2.

### 4.1 Lista deduplicada

#### T01. `GET /api/auth/me` devolve 401 em toda página pública
- **Onde:** `AuthProvider` envolve o app inteiro (`App.tsx:7`); chama `/auth/me` ao montar (`features/auth/authService.ts:25`, `AuthContext.tsx`). Aparece no catálogo, produto, carrinho, login, 404 e visão geral.
- **Convergência:** 12 relatórios (C/A/Ap do catálogo, C/A/Ap do produto, A carrinho, A/Ap login, C/A estados, Ap visão geral).
- **Severidade:** P2. Ruído no console e uma requisição extra no caminho crítico; risco de interceptor redirecionar visitante (A catálogo).
- **Correção:** montar o `AuthProvider` só no layout `/admin` (e na `RotaProtegida`/login), ou o backend responder 200 `{ usuario: null }` (Ap login). [inferência] Tratar o 401 só no JS não tira a linha vermelha do console do navegador; só não chamar, ou responder 200, resolve.

#### T02. Alvos de toque abaixo de 44px
- **Onde (loja):** swatches 32x32 (`Swatches.module.css:11-12` ou `:14-15`; "+N" em `:60-61`; margem em `CartaoProduto.module.css:159`); logo do cabeçalho 124x34 (`CabecalhoLoja.module.css:21-30`, componente compartilhado); produto: abas Frente/Verso/360° 78x30 (`ProdutoPage.module.css:175-186`), bolinhas de cor 30x30 (`:289-295`), setas 30x22 (`:344-352`), campo de quantidade 36x18 e +/- 40x40 (`:406-436`), "Ver tutorial" 63x16, Remover/Concluir 49x16 e 46x16 lado a lado, "Redefinir", "+ Observações" 156x16 (`PersonalizarProduto.tsx:97,236,384-387,561,593`); carrinho: link do nome 19px (`ItemSacola.tsx:41-43`) e logo; pedido: logo 124x34.
- **Onde (admin):** seletor de período 36px (`VisaoGeralPage.module.css:11`), `.itemChip` 36px (`FichaProducao.module.css:154`), `.visao` 32px (`:261`), link "Voltar" 22px (`EmConstrucaoPage.module.css:22-25`), "Tentar de novo" (`VisaoGeralPage.module.css:47`).
- **Convergência:** ~14 (C/A/Ap catálogo; C/A/Ap produto; C/A carrinho; A pedido; A visão geral; C/A/Ap fila; A estados).
- **Severidade:** P1 na loja mobile-first; P2 no admin. Passa o mínimo WCAG 2.5.8 (24px), mas o DESIGN.md exige 44px ("alvos de toque de pelo menos 44px").
- **Correção:** um padrão só, aplicado nos componentes compartilhados: hit-area por `::after { inset: -8px }` (o truque já existe em `CatalogoPage.module.css:223-228`) ou `@media (pointer: coarse)` com 44px. Começar por `CabecalhoLoja`, `Swatches`, `Button tamanho="compacto"`, link do nome na sacola.

#### T03. "Sair" do menu lateral do admin não faz logout
- **Onde:** `NavAdmin.tsx:97-102` é `<Link to="/catalogo">` com rótulo "Sair". O logout real está em `CabecalhoAdmin.tsx:86-88`.
- **Convergência:** 5 (C/A/Ap visão geral; A admin-pedidos; A estados). Ap visão geral chama de "quase Critical".
- **Severidade:** P1 (PC compartilhado: a equipe acha que saiu e a sessão segue ativa; o CLAUDE.md prevê login único para 3 pessoas).
- **Correção:** rotular "Ver loja" (ícone de loja, nova aba) e deixar logout único num menu de avatar no cabeçalho.

#### T04. Navegação do admin: só ícones, itens "em construção", sem barra mobile
- **Onde:** `NavAdmin.module.css:38-47` (`.rot{opacity:0}`), delay de fechamento 400 ms (`NavAdmin.tsx:29-33`), menu abre por cima do conteúdo e cobre o título (Ap), mobile = faixa de 12 ícones com rolagem lateral sem pista (`NavAdmin.module.css:176-200`, `:191`; só 7 de 12 visíveis a 390px), `navegacao.ts:50-53` (`TELAS_PRONTAS` = 3 de 11), `routes/index.tsx:61-67`. `/admin/xyz` cai na 404 da loja (`routes/index.tsx:85`). Vão vertical de ~190px entre menu e título no mobile (`LayoutAdmin.module.css:1-8`, `.raiz` flex-wrap sem `align-content`, medido pelo A estados).
- **Convergência:** 6 (C/A/Ap visão geral; C/A/Ap estados) + A admin-pedidos (rail sem tooltip).
- **Severidade:** P1 (descoberta e honestidade: o menu promete 70% de telas que não existem).
- **Correção:** sidebar com rótulos fixos >= 1100-1200px (recolhível por botão); no mobile, barra inferior com 4-5 destinos + "Mais"; itens não prontos com selo "Em breve" (e `aria-label`) ou ocultos; remover contadores de telas inexistentes (`producao`, `estoque`); `path:'*'` no `/admin` com 404 próprio; `align-content: flex-start` em `.raiz` (uma linha).

#### T05. Caixa-alta com tracking em tudo
- **Onde:** botões (`Button.module.css:17-18`, `CartaoProduto.module.css:205`), rótulos do produto (CAPACIDADE, PREÇO UN., COR · BRANCO), eyebrows e `th` do admin (`FichaPedido.module.css:161-166`, `FilaProducao.module.css:76-78`, `FichaProducao.module.css:358-364, 426-432`), login (`LoginPage.module.css:112-120`), CTA da 404 e do carrinho (13px caps).
- **Convergência:** 9 (C/Ap produto; Ap catálogo; Ap carrinho; Ap admin-pedidos; C/Ap fila; Ap login; Ap estados).
- **Severidade:** P2 (achata hierarquia; "PERSONALIZAR" x 11 cansa; CTA principal de 13px fica menor que o campo de 16px).
- **Correção:** sentence case em botões ("Personalizar", "Adicionar · R$ 39,90"), caixa-alta só em 1 nível de rótulo de seção. **Conflita com o DESIGN.md** (Label/botões "caixa alta curta com espaçamento"): ver D11.

#### T06. Fontes de 10 a 12,5px
- **Onde:** `ProdutoPage.module.css:79`; `FluxoFacil.module.css:90,510`; `PersonalizarProduto.module.css:51,213,487` (10px); `SeletorFluxo.module.css:49`; `CarrinhoPage.module.css:353` (11px); `ListaPedidos.module.css:77,82,90,105` (nome do cliente, o dado principal, em 12,5px); `FichaPedido.module.css:52,98,163,282`; `FichaProducao.module.css:360` (11px); login `.voltar` 12px, `.label` 12px; indicadores da visão geral 12-13px.
- **Convergência:** ~14.
- **Severidade:** P2 (piso 12px; 13-14px para apoio no mobile; px fixo não escala com preferência de fonte).
- **Correção:** tokens `--texto-xs` em rem (0,8125rem mínimo); nome do cliente em `--texto-sm` (14px).

#### T07. Rosa com vários significados e rosa de marca em texto pequeno
- **Onde (semântica):** marca, ação, foco, seleção de linha, "Em produção", faturamento, badge de pendência, atraso, área de impressão, fundo do bloco de arte. `ListaPedidos.module.css:66-67`, `FichaPedido.module.css:134-141,186`, `FilaProducaoPage.module.css:120-122,162-164`, `--cor-status-producao` = rosa em `tokens.css`, fio e marcadores do checkout (`EtapasCheckout.module.css:81,119-129`), preço = cor de ação (`CartaoProduto.module.css:150-156`).
- **Onde (contraste):** botão `.adicionar` do produto usa `--cor-marca` #f4274f: branco sobre ele = 4,0:1 em 13px/800 (`ProdutoPage.module.css:448`, hover `:467`); links "Ver tutorial"/"Concluir" (`PersonalizarProduto.tsx:97,387`); badge do menu admin 3,9:1 (`NavAdmin.module.css:142-151`); "01" do checkout 4,0:1 (`CarrinhoPage.module.css:55-57`). O DESIGN.md já diz "Don't colocar texto branco pequeno sobre #F4274F".
- **Convergência:** semântica 7 (Ap admin-pedidos, Ap fila, Ap visão geral, Ap carrinho M1, A catálogo P3-2, C catálogo #8, C produto); contraste 3 (Ap produto C2, A visão #4, Ap carrinho M4).
- **Severidade:** contraste do CTA principal P1; semântica P2.
- **Correção:** `--cor-acao` (#d81b43) em todo fundo/texto pequeno; `--cor-marca` só para decoração, anéis e tracejados. Seleção neutra (cinza + barra grafite 3px); atraso em `--cor-erro` + ícone; "Em produção" em matiz próprio; recebido neutro.

#### T08. Sem dark mode
- **Onde:** projeto inteiro (`index.css:11` `color-scheme: light`, nenhum `prefers-color-scheme`).
- **Convergência:** 9 (A de quase todas as telas; Ap catálogo).
- **Severidade:** P3 (decisão). Ap catálogo chama de High, A catálogo de P3 (divergência D5).
- **Correção:** registrar como intencional para a loja (DESIGN.md "Regra do Papel"); `color-scheme: light` explícito onde falta (login `.folha`, A login #8); avaliar dark só no painel se houver uso em bancada.

#### T09. `statusPedido` duplicado (e um terceiro tipo local)
- **Onde:** `features/admin/statusPedido.ts` x `features/orders/statusPedido.ts` (rótulos/etapas divergem; `FilaProducaoPage.tsx:6` importa um, `FichaProducao.tsx:6-13` outro; também `codigo()` em `FilaProducaoPage.tsx:14` x `codigoPedido` em `statusPedido.ts:67`). Terceira cópia: `PedidoPage.tsx:12,22-27` com só 4 status. Chave `Á_VISTA` com acento (`orders/statusPedido.ts:31`).
- **Convergência:** 7 (C/Ap admin-pedidos; C/A/Ap fila; C/Ap pedido).
- **Severidade:** P1 (é a causa raiz do P0 do pedido público).
- **Correção:** um módulo único (a `etapa` do admin vira extensão); `PedidoPage` consome `STATUS_PEDIDO`/`ORDEM_STATUS` com fallback `?? 'Em andamento'`.

#### T10. `aria-live` no `<article>` inteiro
- **Onde:** `FichaPedido.tsx:125`, `FichaProducao.tsx:34`.
- **Convergência:** 6/6 (C/A/Ap em Pedidos e Fila). Severidade citada: P1 (C/A fila), P2 (A pedidos), P3 (C pedidos), Medium (Ap).
- **Severidade consolidada:** P2.
- **Correção:** remover do artigo; região `role="status"` pequena ("Pedido LAY-123 aberto", "Status alterado para Pronto"). Também dar `role="status"` aos "Carregando…"/vazio (`ListaPedidos.tsx:71,82`, `PedidoPage.tsx:56`, `FilaProducaoPage.tsx:88`).

#### T11. Mudança de status sem confirmação nem desfazer (dispara e-mail)
- **Onde:** `FichaPedido.tsx:157-169, 265-276`; `FichaProducao.tsx:85-97 (avancar), 161-164`; `usePedidos.ts:79-85` (e-mail).
- **Convergência:** 6/6.
- **Severidade:** P1. Três pessoas no mesmo login e botão de largura total.
- **Correção:** toast "Pedido LAY-123 em produção · Desfazer" por ~8 s; confirmação curta só no passo final ("Marcar como retirado/enviado": "Sai da fila e avisa o cliente"); "Voltar etapa" em menu secundário. Exige que o backend aceite regressão e que o e-mail seja adiado/cancelável: decisão (D-09).

#### T12. Cores e medidas fora dos tokens
- **Onde:** login `LoginPage.module.css:14 (#151515), 232, 249, 264, 291, 306, 311`, `LoginPage.tsx:12,13,55,195-200`; `CabecalhoAdmin.module.css:64,84/85,100,157,159 (#fff)`, `VisaoGeralPage.module.css:30` e raios 9/14/16/22px; `FichaProducao.module.css:248,272 (#fff), 298 (#b3261e), 274,317,331 (rgb)`; `EmConstrucaoPage.module.css:3-25` (px); `PedidoPage.module.css:32,40` (fallback `rgb(0 0 0/.1)`); foco redefinido em 2px (`CabecalhoAdmin.module.css:69-72,88-91,164-167`).
- **Convergência:** 7. **Concentrado em login/admin**: A catálogo, produto e carrinho reportam zero hex solto nas telas da loja.
- **Severidade:** P3.

#### T13. Gestão de foco e anúncio de estado
- **Onde:** carrinho (foco vira BODY ao remover item: `CarrinhoPage.tsx:112-118`, `ItemSacola.tsx:87`; pedido realizado: `:136-138,382-395`), login (botão `disabled` solta o foco após 401: `LoginPage.tsx:30-39,171`), Pedidos e Fila no mobile (abrir/voltar: `PedidosPage.tsx:92`, `FilaProducaoPage.tsx:60-61,133-138`), sino da visão geral (hash sem `.focus()`: `CabecalhoAdmin.tsx:67`, `VisaoGeralPage.tsx:125`), pedido público (sem foco/anúncio ao carregar).
- **Convergência:** 8.
- **Severidade:** P2.
- **Correção:** `aria-disabled` em vez de `disabled`; mover foco para o h2 `tabIndex=-1` ao abrir/concluir; devolver foco ao item ao voltar.

#### T14. Carregando só em texto, vazio sem orientação, lista antiga junto do erro
- **Onde:** `PedidoPage.tsx:56`, `VisaoGeralPage.tsx:72-94`, `ListaPedidos.tsx:71,82`, `FichaPedido.tsx:131`, `FilaProducaoPage.tsx:88,148-151`, `FichaProducao`; "Precisa de atenção" renderiza só o título com 0 alertas (`VisaoGeralPage.tsx:124-140`); busca sem resultado mostra "Fila zerada" (falso) (`FilaProducaoPage.tsx:41,145-152`); caixa amarela de observação mesmo vazia (`FichaProducao.tsx:357-360`).
- **Convergência:** 11.
- **Severidade:** P2 (os dois estados enganosos "Fila zerada" e bloco vazio são P1/P2 conforme a tela).
- **Correção:** skeleton com geometria final; vazio com voz e ação ("Nada pendente. Pix, estoque e artes em dia."; "Limpar filtros"); condicionar "Fila zerada" a `pedidos.length === 0`.

#### T15. Repetições e duplicidades de conteúdo
- **Onde:** garantias "Pix ou cartão / Envio ou retirada" em hero, passo 3 e rodapé do catálogo (`CatalogoPage.tsx:24-27,112-119`) e no Resumo do carrinho (`CarrinhoPage.tsx:305-314`); promessa do e-mail repetida 3x no checkout; preço duas vezes no produto; "Passo 1 de 3" + stepper; "Total" duplicado (`CarrinhoPage.tsx:235-238, 292-295`); busca duplicada no admin (cabeçalho x lista de pedidos, `CabecalhoAdmin.tsx:22-25,44-56` x `ListaPedidos.tsx:48-56`; a global promete "produto" mas filtra só número/cliente, `PedidosPage.tsx:45-51`); status em 3 lugares na fila (pill, barra, lista).
- **Convergência:** 10.
- **Severidade:** P3 (slop) / P2 para a busca duplicada (A P1, Ap High).
- **Correção:** manter cada fato em um lugar; esconder a busca global em `/admin/pedidos` ou ligá-la ao mesmo estado.

#### T16. A arte do cliente é invisível fora do editor
- **Onde:** sacola e resumo (`ItemSacola.tsx:28-30`, `CarrinhoPage.tsx:263-265`, usam `ImagemProduto` mesmo existindo `ArteEnviada.chavePreview`); pedido público (itens só texto; `orders.service.ts:78-86` não devolve `customization`/arte); ficha de Pedidos (`FichaPedido.tsx:58-61` ícone genérico); Fila (preview sempre uma caneca CSS, `FichaProducao.tsx:246-281`); visão geral (Ap sugere miniatura na fila).
- **Convergência:** 7.
- **Severidade:** P1.
- **Correção:** miniatura = prévia da arte sobre o produto, com marcas de corte ("prova de gráfica"), reaproveitada em sacola, resumo, pedido público (sem dados pessoais), ficha e fila. A parte de backend (expor `artUrl`/`customization` no `select` público) é decisão (D-10).

#### T17. Texto de bastidor/dev dito ao cliente ou à equipe
- **Onde:** "Pedido revisado! O pagamento com cartão pelo Mercado Pago entra na próxima etapa do projeto." com selo verde (`CarrinhoPage.tsx:150-154`); "Você digita os dados no ambiente seguro do Mercado Pago" (`EtapasCheckout.tsx:257`); "Esta tela ainda vai ser desenhada" / "é um dos próximos passos do painel" (`EmConstrucaoPage.tsx:10-15`).
- **Convergência:** 5.
- **Severidade:** P0 no cartão (engana sobre pagamento); P1 no admin.
- **Correção:** estado "Em breve/indisponível" honesto; nada de sucesso para o que não aconteceu; "Disponível em breve" + o que a tela fará + atalho útil.

#### T18. Sem caminho de suporte (WhatsApp) nos becos sem saída
- **Onde:** pedido inválido/erro, 404, "Em construção". O CLAUDE.md prevê WhatsApp só como botão de suporte (existe link em `RodapeLoja.tsx`).
- **Convergência:** 5 (C/Ap pedido, C/A/Ap estados).
- **Severidade:** P2.
- **Correção:** "Falar com a Layne" com `wa.me/...?text=Pedido #N`. No admin, normalizar `wa.me/55` (`FichaProducao.tsx:109`, `FichaPedido.tsx:183-191`: quebra se o número já vier com 55; 3 relatórios).

#### T19. Eixo do layout no desktop não bate com o cabeçalho
- **Onde:** hero do catálogo em x=144 contra cabeçalho/grade em x=120 (`CatalogoPage.module.css:17-21` x `:125,:278`); pedido público: logo em x=145, conteúdo em x=424 (`PedidoPage.module.css:6-14`, 40rem); 404 alinhada à esquerda com ~65% da largura vazia (`NaoEncontradoPage.module.css:2-11`).
- **Convergência:** 7.
- **Severidade:** P2.
- **Correção:** o mesmo `width: min(var(--largura-max), 100% - 2*var(--gutter))` nas três; compor ou centralizar a 404.

#### T20. Higiene técnica/SEO
- **Onde:** rotas de protótipo `/catalogo/v1-v5` importadas estaticamente (`routes/index.tsx:3-9, 80-84`, A catálogo); sem `meta description`/`canonical`; título genérico e sem `noindex` em login e pedido (`<title>` = "Layne Personalizados"); editor/3D sem `React.lazy` (`ProdutoPage.tsx:16`); `onAbrirCarrinho={() => undefined}` (botão morto no pedido, `PedidoPage.tsx:54`); data congelada (`VisaoGeralPage.tsx:37`); sem polling/refetch na fila e pedidos (`useFilaProducao.ts:21-29`, `usePedidos.ts:24-32`); refetch duplo de 100 pedidos a cada status (`FichaPedido.tsx:140`); comentário velho (`LayoutAdmin.tsx:6-10`).
- **Convergência:** ~10. **Severidade:** P2/P3.

### 4.2 Divergências entre relatórios e qual lado é mais provável

| # | Tema | Lado 1 | Lado 2 | Mais provável e por quê |
|---|---|---|---|---|
| D1 | Severidade do Pix PAGO e do cartão | C: **P0** (3 itens) | A: **P1**, "nenhum P0 na interface"; Ap: só no rótulo (M3) | **P0 para lançamento.** O código chama de "TEMPORÁRIO" (`enviarPedido.ts:6-12`), então é aceitável em dev, mas viola a regra do CLAUDE.md. A discordância é de régua (A olhou só a interface). |
| D2 | Poda do login | C e Ap: podar miras, tira CMYK de 6 cores, tracejado, rótulo | A: "não é slop", CMYK "aceitável" | **Podar.** 2 de 3, e o DESIGN.md diz "acento CMYK só em pingos pequenos"; 6 cores não é CMYK (verde e roxo fora do processo). Manter cortes do card + overprint do botão. |
| D3 | KPIs da Visão geral são slop? | A (código): anti-patterns **4/4**, "tem rótulo, valor e apoio reais" | C e Ap: **template SaaS** (4 cards idênticos, pastilha de ícone, cada um numa cor sem significado) | **C e Ap.** Conferi `visao-1440.png`: 4 cards iguais com pastilhas rosa/azul/roxo/amarela, rosca 5 x 1 e tooltip fixo no pico. O próprio A admite "tile de ícone + número grande repetido 4x sem hierarquia". |
| D4 | Peso dos alvos de toque | C catálogo e A produto: P1 | A catálogo: P2; WCAG AA mínimo 24px passa | **P1 na loja mobile-first**, P2 no admin: o padrão do projeto é 44px. |
| D5 | Dark mode | Ap catálogo: High | A (várias): P3, "registrar como intencional" | **P3/decisão.** A loja é "papel branco" por Regra do Papel; fotos têm fundo claro (o próprio Ap diz "não é urgente"). |
| D6 | "Baixar arte HD" desabilitado | C Pedidos: **P0** | A: P1; Ap: High | **P1, mas bloqueia a v1.** É bloqueio de backend (rota autenticada), não de interface. [inferência] A Fila (`FichaProducao`) já tem PNG/JPEG/PDF/JSON, habilitados quando há `arteHd`; a ficha de Pedidos fica desabilitada: duas fichas com comportamento diferente para a mesma ação. |
| D7 | Hierarquia nome x preço no card | C catálogo: nome 1rem grafite, preço grafite, rosa só na ação | A catálogo P3-2: preço em rosa "sugere promoção"; DESIGN.md: preço em `--cor-acao` | **Decisão de design.** Mínimo consenso: nome não pode ser menor que o preço (15px x título). Atualizar o DESIGN.md depois de decidir. |
| D8 | Fio/gota de tinta do checkout | C: pesado e lento (~1,5 s até os campos); reservar para um momento, fio leve no mobile | Ap: é a assinatura, manter; cortar marcadores coloridos e encurtar (~1,9 s) | **Conciliar:** manter o fio, cores neutras (rosa único), coreografia <= 700 ms e foco imediato. Os dois concordam que está longo (1,5 a 1,9 s). |
| D9 | Selos amarelo "Mais vendido" e roxo "Novo" | C catálogo: cores alheias à marca; usar um selo grafite | DESIGN.md: amarelo para "Novo/Mais vendido", roxo para "Personalizável" (Regra do Pingo) | **Conflito com o DESIGN.md.** Decidir e atualizar o documento (seção 7, D-19). |
| D10 | Pílulas em tudo | C produto: raio 6-8px e marcas de corte | DESIGN.md: pílula em botões/chips/tags | **Direção mudou para "gráfica premium"**; DESIGN.md é seed. Tratar como decisão de sistema, não de tela. |
| D11 | Caixa-alta nos botões | 9 relatórios: sentence case | DESIGN.md: Label/botões em caixa alta com tracking | **Maioria.** Mas só mudar com o DESIGN.md atualizado. |
| D12 | CTA duplicado no mobile (carrinho) | C: medido, `display: flex` computado em 390; Ap H2 viu os dois no screenshot | A: não notou (Responsivo 4/4) | **C e Ap (duas medições independentes).** Pendente de reconfirmação: o screenshot que abri (`carrinho-sacola-390.png`) só mostra a barra fixa na dobra, o botão do Resumo fica abaixo. |
| D13 | `AGUARDANDO_APROVACAO` no pedido público | C P0, Ap Critical | A não aponta | **Real.** Dois relatórios apontam `statusPedido.ts:11` e `orders.service.ts:74` com 5 status; `PedidoPage.tsx:12,22-27` só tem 4. O A leu só o erro de rede. |
| D14 | Categorias vazias no catálogo | C: Capinhas/Carregadores com 0, **Embalagens com 1** | A: Embalagens, Carregadores e Capinhas vazios | Pequena diferença de dados (mock em edição). Resolver igual: ocultar categoria sem produto. |
| D15 | Manipulação direta no editor | C: P0; Ap: High | A: "editor funcional" (como ponto positivo) | **C e Ap.** O A avaliou a funcionalidade presente (texto, upload, snap), não o requisito do CLAUDE.md de arrastar/redimensionar/girar sobre o produto. |
| D16 | Transições sem `prefers-reduced-motion` | Ap produto M6: CSS não tem | A produto #10: há regra global em `index.css:141` | **A**, que cita a regra global. Sem ação. |
| D17 | Severidade de `aria-live` no artigo | A/C fila: P1 | A/C pedidos: P2/P3; Ap: Medium | **P2** (impacto só para leitor de tela; correção barata). |
| D18 | Reduzir ou manter acessório "status" na ficha da Fila | Ap: remover o pill, manter a barra | C: barra de 3 segmentos redundante com pílula e stepper | Convergem: **um indicador só.** |

---

## 5. Catálogo de UI slop e guia anti-slop

### 5.1 Slop encontrado

| # | Slop encontrado | Onde | O que fazer no lugar |
|---|---|---|---|
| 1 | 4 cards de KPI idênticos, pastilha de ícone, cada um numa cor sem significado | Visão geral (`VisaoGeralPage.tsx:98-111`; alertas `.alertaIcone` `VisaoGeralPage.module.css:173-183`) | Fila de produção como herói no topo; KPIs numa faixa única de 4 números com filete, sem ícone nem tom; cor só quando significa (rosa = ação necessária); KPIs acionáveis ("Aguardando pagamento (Pix)", "Para entregar hoje") que linkam para a lista filtrada |
| 2 | Rosca com número central para dados 5 x 1 e legenda com zeros | `RoscaStatus.tsx` | Funil horizontal Recebido, Em produção, Pronto, Entregue (reaproveita as etapas da fila) ou lista só de status > 0, clicável |
| 3 | Gráfico de área com tooltip escuro fixo no pico e 24 dias a R$ 0; "hoje parcial" parece queda | `GraficoVendas.tsx:59` | Barras (zero = ausência), tooltip só em hover/foco, ponto vazio para hoje, altura própria (~80px de espaço morto) |
| 4 | Avatar "LA / Equipe Layne / Administradora" fixo | `CabecalhoAdmin.tsx:76-84` | E-mail real do `useAuth().usuario` |
| 5 | Linha de lista "CRUD" (código, "há X", nome, pill) + `<select>` de status | `ListaPedidos.tsx:48-68, 92-101` | Cartão de produção com miniatura da arte, produto x qtd, retirada/envio, prazo, sinal de risco ("arte faltando", "cliente quer aprovar"); chips de status com contagem; grupos "Para produzir / Aguardando cliente / Sem pagamento / Entregues" |
| 6 | Kit de painel: cartão branco raio 20, sombra 1px, pill com bolinha, rosa de ação | Admin (todas) | Ficha como "ordem de serviço": prova da arte grande sobre xadrez de transparência, código LAY-123 como etiqueta de bancada, barra de etapas como "régua de impressão" com marcas de corte; um único cartão com divisórias em vez de cartão dentro de cartão |
| 7 | Faixa lateral colorida de 4px como único indicador de status | `FilaProducaoPage.module.css:129-134` | Chip com texto no cabeçalho do item ou seções agrupadas com título e contagem |
| 8 | Caixas pastel sempre presentes (amarela "observação" mesmo vazia, roxa "aprovação") com eyebrow em caixa-alta | `FichaProducao.tsx:357-360, 368-373`, css `:414-445` | Renderizar só quando há conteúdo; um único estilo de "atenção" (borda esquerda 3px + ícone) |
| 9 | Eyebrow/rótulo em caixa-alta com tracking de 11-12px | Admin, produto, login (T05) | Rótulo normal de 13-14px, peso 600; caixa-alta só em 1 nível |
| 10 | Caneca CSS fixa para qualquer produto; caneca vetorial plana com gradiente cinza e sombra elíptica ("clip-art") | `FichaProducao.tsx:246-281`, css `:302-351`; produto | Template/foto do produto com área de impressão (já previsto no escopo); legenda e toggle dinâmicos ("No copo", "Na camiseta"); caneca CSS só como fallback |
| 11 | Pílulas arredondadas em tudo | Produto (capacidade, abas, segmentados), fila (status, chips, busca) | Pílula só para status; raio 6-8px no resto; marcas de corte nos cantos da área de impressão como motivo (ver D10) |
| 12 | Painel de editor "form de SaaS": sliders, 4 botões cinza de camada | `PersonalizarProduto.tsx:569,599`, `PosicionadorEstampa.tsx:118` | Handles no próprio canvas (mover/escala/rotação), toolbar contextual sobre o elemento (fonte, cor, camada), abas Texto/Cor/Posição/Camadas; sliders só para refino |
| 13 | Stepper de bolinhas + cartões com miniatura pontilhada cinza; "Passo 1 de 3" repetido | `FluxoFacil.module.css:274` | Estilo aplicado na caneca real do cliente com a cor escolhida; um indicador de passo só |
| 14 | Caixa verde pastel "Tudo pronto!" | Passo 3 do Fácil | Resumo em linha ("Caneca branca · Foto + nome · 1 un · R$ 39,90") e CTA único |
| 15 | Carrossel de fotos de estúdio com respingos coloridos/confete (placeholder gerado por IA) | Hero do catálogo (`fotosVitrine.ts`) | 2-3 fotos reais de produto personalizado (nome, foto, logo) com legenda curta e link ao produto; fatias laterais do carrossel mobile viram "peek" de 12-16px |
| 16 | Grade de 11 cards idênticos com o mesmo botão contorno "PERSONALIZAR" | `CartaoProduto.module.css:77-81,168-179` | Ritmo: primeiro/"mais vendido" em span 2, faixa editorial no meio ("Com o seu nome" com caneca real); CTA preenchido no mobile (`@media (hover:none)`); botão só quando o item não é personalizável |
| 17 | Selos sólidos amarelo/roxo | Catálogo | Um selo só, grafite com texto claro (ou texto pequeno sem fundo). Depende de D9/DESIGN.md |
| 18 | Garantias com ícone decorativo e frases genéricas ("Pix ou cartão", "Acompanhe a produção...") | Hero do catálogo, Resumo do carrinho (`CarrinhoPage.tsx:305-314`) | Remover; ou informação útil de gráfica: prazo de produção, "enviamos prova da arte antes de imprimir", tamanho mínimo da arte |
| 19 | Contador "01 / 02" sem função (e que contradiz as etapas 1-2-3) | `CarrinhoPage.tsx:177-179` | Remover (o h1 já diz) ou um único indicador de 4 passos |
| 20 | Marcadores azul/verde/roxo por etapa do checkout (arco-íris sem significado; verde colide com "sucesso") | `EtapasCheckout.module.css:119-129` | Marcadores sempre rosa (aberto = contorno, concluído = preenchido + check) |
| 21 | Selo verde de sucesso para algo que NÃO aconteceu | Toast do cartão | Estado "Em breve" honesto (T17) |
| 22 | Cartão-opção "ícone cinza + título + descrição + rádio" tipo Stripe/Shopify | `EtapasCheckout.tsx:312-336` | Ícone Pix/cartão em tinta no estado marcado; retirada com endereço e horário da loja; Pix com valor |
| 23 | Botão pílula caixa-alta + seta em todo CTA | Carrinho (4 lugares) | Seta só onde há avanço de fase; dois primários idênticos no pós-pedido viram primário + secundário |
| 24 | Thumbnail genérico do produto no lugar da peça personalizada | `ItemSacola.tsx:28` | Prova da arte com marcas de corte; linha do item como "ordem de serviço" (produto, cor, arte, observação completa, quantidade) |
| 25 | Página-recibo: H1 gigante como status, texto cinza, lista de filetes, 60% da tela vazia; os 4 status ficam idênticos | `PedidoPage.tsx`, `.module.css:16-25, 35-51` | Linha do tempo "prova de impressão" (CMYK/marcas de corte, uma animação de preenchimento), chip de status com tokens `--cor-status-*` (já existem em `tokens.css:174-188`), nº do pedido `LAY-1042` com peso, instrução de retirada em destaque no PRONTO |
| 26 | Erro genérico com CTA "Ver o catálogo" | Pedido inválido, 404 | Causa provável + "Tentar de novo" (rede) + WhatsApp; 404 com busca/categorias e, em `/pedido/:token`, "Não achamos esse pedido" |
| 27 | Login: 3-4 camadas de adereço de gráfica dizendo a mesma coisa (grade 32px, 2 miras de canto, 4 cortes, tira CMYK de 6 cores, tracejado do rodapé); sombra dura rosa em botão e campo; gota genérica no lugar da logo; rótulo mono redundante | `LoginPage.tsx:44-51,194-201`, `LoginPage.module.css:15-18` | Uma assinatura: folha de prova com marcas de registro + botão com overprint; remover tira CMYK (ou 4 faixas reais), miras e tracejado; sombra dura só no botão; logo oficial |
| 28 | Cartão branco centrado "em construção" com copy de dev | `EmConstrucaoPage.module.css:1-11` | Mesma linguagem da 404: peça tracejada "em breve", `MarcasDeImpressao`, ícone grande do item de menu, descrição de uma linha e atalho para a tela pronta mais próxima |
| 29 | 404 com caneca de 120px apagada, coluna esquerda e 65% vazio | `NaoEncontradoPage.module.css:2-11,19-21`, `PecaEmBranco.module.css:3` | Peça de 220-320px, composição em 2 colunas ou centralizada; cabeçalho da loja; logo sem retângulo off-white |
| 30 | Microcopy genérica | "Do seu jeito.", "Nenhuma observação.", "Fila zerada", "Continue de onde parou" | Copy de gráfica: "Caneca com a sua cara", "Sem observação. Pode produzir.", "Essa página não saiu da impressora" |
| 31 | Glow sob botão primário | `--sombra-acao` (`FichaProducao.module.css:456-460`) | Botão sólido. (O DESIGN.md prevê sombra de ação: conflito menor, decidir) |
| 32 | Placeholder cinza com `opacity .8` (~4,0:1) e só em um campo | `Controle.module.css:18-21` | Sem opacity (5,3:1+); rótulo fixo e exemplo só onde o formato confunde (WhatsApp) |

Não é slop (achado explícito de vários relatórios): ausência de glassmorphism, gradiente em texto, emoji como ícone, sombras padrão, "+12%" inventado, cards aninhados.

### 5.2 Guia anti-slop do projeto (síntese)

[inferência: síntese minha a partir dos 27 relatórios]

**Preservar como assinatura**
- Marcas de corte no hover/foco do card de produto e nos cantos do card de login e da 404; retícula de papel nos fundos de card (escurecer 2-3% para produtos brancos não sumirem).
- A caneca com área de impressão tracejada (404, produto, fila) e a `PecaEmBranco`: é o melhor elemento reaproveitável.
- O fio/gota de tinta do checkout, **uma vez por pedido** e leve.
- O título "Entrar na produção" e, em geral, botões com nome de tarefa de bancada ("Iniciar produção", "Marcar como pronto").
- H1 gigante com tracking negativo no catálogo; "R$" menor que o número; numerais finos em "Como funciona".
- Sombra de overprint no botão do login (só ali).
- Filtros aplicados como pílulas removíveis; estado na URL (`?busca=&status=&pedido=`); copy de erro sem culpar o cliente; a barra de etapas da fila e o aviso "recebe um e-mail" antes do clique.
- O toque de `CafeServido` no produto (Ap: "manter").

**Cortar**
- Decoração que repete o que o rótulo já diz (ícones de garantia, pastilhas de KPI, contador "01 / 02", tira CMYK).
- Cor sem significado (arco-íris por etapa, KPI de uma cor cada) e sucesso falso.
- Cartão dentro de cartão e o mesmo peso visual em tudo.
- Caixa-alta com tracking como padrão de rótulo.

**Princípios**
1. **Uma assinatura por tela; o resto fica quieto.** Se há três "adereços de gráfica", sobra um.
2. **Uma cor, um significado.** Rosa = marca/ação/foco. Status, atraso, seleção e erro ganham matizes próprios (DESIGN.md "Regra da Uma Voz").
3. **A estrutura diz algo verdadeiro.** Numeração, "CMYK" e etapas só existem se codificam informação real.
4. **A arte do cliente é protagonista**, em todas as telas em que o pedido aparece.
5. **Honestidade de estado.** Nunca "sucesso" para o que não aconteceu; nunca "não encontrado" para falha de rede; nunca total sem dizer que falta frete.
6. **No admin, ação antes de métrica.** O que produzir/cobrar agora vem antes de gráficos.
7. **Alvos de 44px, fonte >= 12px, contraste >= 4,5:1 por token**, nunca por exceção local.
8. **Copy específica de gráfica**, em tom caloroso e direto; sem texto de bastidor.
9. **Remover um acessório** antes de adicionar outro.

---

## 6. Achados por tela

Régua: **P0** bloqueia lançamento ou engana o cliente; **P1** quebra tarefa/confiança ou prejudica o mobile-first da loja; **P2** atrito real; **P3** polimento. Entre parênteses, quem apontou e a severidade original quando difere. Itens marcados "(seção 7)" dependem de decisão do Gabriel.

### 6.1 Catálogo `/catalogo`

**P0:** nenhum.

**P1**
- **Chips de categoria levam a "Nenhum produto"** (Capinhas, Carregadores; Embalagens com 0 ou 1 conforme o relatório). `CatalogoPage.tsx:160-180` (C) / `:189-199` (A); texto do vazio em `SemResultados.tsx:19-21` ("Tente outra palavra"). Fix: ocultar ou desabilitar com contagem; mensagem "Ainda não temos produtos em Capinhas" + "Ver todos". (C, A)
- **`SecaoAcessorios` não renderiza** (`SecaoAcessorios.tsx:62-69` devolve `null` sem produtos) enquanto os chips existem; decidir se acessórios entram (seção 7, D-08). (C, A)
- **Swatches 32x32 e logo 124x34** no mobile. `Swatches.module.css:11-12`/`:14-15`, `:60-61`; `CartaoProduto.module.css:159`; `CabecalhoLoja.module.css:21-30`. Fix: T02. (C P1, A P2, Ap High)

**P2**
- Hero desalinhado 24px com cabeçalho e grade. `CatalogoPage.module.css:17-21` x `:125,:278`. (A P1, Ap High)
- Título do hero (line-height 0.92) encosta no lead; descendente do "j". `CatalogoPage.module.css:38-42`, `:44-48`/`:46`. Fix: margem `--esp-5/6`, line-height 1,0. (C, A, Ap)
- Fotos do hero: placeholders de estúdio gerados por IA, sem mostrar o que se vende; carrossel mobile mostra fatias laterais. `fotosVitrine.ts`; `CarrosselVitrine.module.css:30-34` (pausa só no hover: adicionar `:focus-within`; máscara nas bordas). (C, A P3-6, Ap)
- CTA "Personalizar" em contorno repetido 11x, só vira cheio no hover; sem peso no mobile. `CartaoProduto.module.css:77-81,168-179`. (C, A, Ap)
- Nome (0.9375rem, `CartaoProduto.module.css:129`) menor que o preço (rosa, bold, `:150-156`); nomes quebram em 2-3 linhas e desalinham preço/cores/botão (`:121-148`; `CatalogoPage.module.css:253-260`). Fix: `min-height: 2lh`/line-clamp 2, capacidade em linha própria. (C, A, Ap; ver D7)
- Dois sistemas de filtro sobrepostos; botão "Buscar" só rola a página. `CatalogoPage.tsx:79-81`. (C)
- Card clicável: `<button>` com `aria-hidden` e `tabIndex=-1`. `CartaoProduto.tsx:47-55`. Fix: link real no `h3` com stretched link. (A P3, Ap Medium)
- Filtros de preço e "só personalizáveis" fora da URL. `filtrosUrl.ts:10-12,36-41`; `CatalogoPage.tsx:68-71`. (A)
- Foco do `<select>` de ordem só com box-shadow. `Controle.module.css:23-30`. (A)
- Rotas `/catalogo/v1-v5` no bundle da loja. `routes/index.tsx:3-9,80-84`. (A)
- Copy do H1 "Do seu jeito." não diz o que é. (C)
- 401 em `/api/auth/me` (T01). Buraco na última linha da grade (Ap). Hero com `height: 480px` e `overflow:hidden` (`CatalogoPage.module.css:356,31`) corta com zoom de texto 200% (Ap; `min-height`).

**P3**
- Garantias duplicadas em 3 lugares (`CatalogoPage.tsx:24-27,112-119`). "Como funciona" só depois de ~2000px. Alturas/bordas diferentes entre "Filtrar" e select (`CatalogoPage.module.css:172-180,329-335`). "Ordenar por" some no mobile (sem prefixo "Ordem:"). Card órfão no fim da grade. Reticulado sutil demais para produtos brancos. Selos de paleta alheia (D9). Sem `meta description`/`canonical`. Carrossel duplica 12 `<img>`. Chips rolam sem fade (Ap). Sem dark mode.

### 6.2 Produto + editor 2D `/produto/:id`

**P0**
- **Mobile: a prévia some enquanto se edita** (em 390px a caneca fica 1000px+ acima do campo de texto; só o mini-canvas de 176px reage). `ProdutoPage.module.css:547-553` (`.palco` sticky só em media query larga) / `:138-146`. Fix: `.previa` sticky `top:0; height:38svh` abaixo de 900px, compacta ao editar; ou botão "Ver prévia" com bottom sheet. (C P0, Ap Critical)
- **Modo Livre sem manipulação direta**: tamanho/rotação por sliders (`PersonalizarProduto.tsx:569,599`), posição num pad separado (`PosicionadorEstampa.tsx:118`), `Visualizador3D` com `touch-action: pan-y` (`Visualizador3D.tsx:330`, `Visualizador3D.module.css:5`) então tocar na caneca gira em vez de editar. O CLAUDE.md pede "arrasta, redimensiona e gira; preview aplicado na foto do produto" com Fabric.js ou Konva. Fix: modo "Editar arte" que trava o giro, mostra face plana com handles; pinça para tamanho/rotação; mini-canvas `min(100%, 320px)`. (C P0, Ap High; ver D15, seção 7 D-15)
- **Aprovação de arte pelo cliente ausente** (grep "aprova" só encontra o admin). Fix: toggle "Quero aprovar a arte antes de produzir" junto às observações, levado em `extras` (`ProdutoPage.tsx:223`). (C P0; seção 7, D-05)

**P1**
- **Contraste do CTA principal 4,0:1** (`.adicionar` branco sobre `--cor-marca`): `ProdutoPage.module.css:448` (hover `:467`); links "Ver tutorial"/"Concluir" `PersonalizarProduto.tsx:97,387`. Fix: `--cor-acao`. (Ap Critical)
- **Alvos < 44px** (lista em T02). (A P1, Ap High)
- Observações só no Livre e escondidas em link de 11px (`PersonalizarProduto.tsx:223,236`); no Fácil não existe campo. (C)
- Nome longo cortado em silêncio por `maxLength` (`FluxoFacil.tsx:151`), sem contador, sem auto-fit; texto encosta na borda da área. (C)
- Dois CTAs concorrentes: "Continuar" desabilitado, mas "ADICIONAR" sempre ativo adiciona caneca lisa em qualquer passo (`ProdutoPage.tsx:461`). Fix: botão conforme progresso ("Personalizar" / "Adicionar · R$ x" / "Enviando arte…"). (C)
- Cor do produto duplicada (`ProdutoPage.tsx:363-386` e passo 3). (C)
- Feedback de "adicionado" fora de vista: cabeçalho não sticky (`ProdutoPage.tsx:276`); no mobile o toast cobre o formulário. (C)
- Envio da arte sem progresso real (`ProdutoPage.tsx:462`); falha = toast genérico. (C)
- Painel Livre com ~15 controles em ~1100px; editor abaixo da dobra no desktop (começa em y≈700; barra fixa de 81px); capacidade com uma só opção parece botão selecionado (`ProdutoPage.tsx:345-353`). Fix: abas Texto/Cor/Posição/Camadas; `.opcoes` sticky com rolagem interna. (C, Ap)
- 401 `/api/auth/me` (T01). (C, A P1, Ap)

**P2**
- Texto novo nasce "Texto vazio" a 13%, invisível na caneca. (C, A P3 #11)
- Fontes 10-11px (T06). Barra fixa cobre conteúdo a 900px de altura (`padding-bottom`). Erro de upload só em cor (`role="alert"`, borda). "Escolher do celular" no desktop. Descrição genérica sem área em cm, prazo, material. (C)
- Sem `React.lazy` para o modo Livre/3D/Tour (`ProdutoPage.tsx:16`). Upload `sr-only` anunciado duas vezes. `<ol>` do Fácil sem `aria-current="step"`. `outline:none` em `.pergunta:focus` (`FluxoFacil.module.css:153-155`). (A)
- Remover e Concluir colados; remover é destrutivo sem "Desfazer". Campo de quantidade aceitou texto e virou 202 (R$ 8.059,80): limitar e dar feedback. "Continuar" desabilitado sem `aria-describedby` na mensagem. Nomes "Fácil/Livre" pouco claros. (Ap)
- Dica de giro longa mistura gesto e aviso (`ProdutoPage.tsx:320-325`). (C, Ap)

**P3**
- Barra FRENTE/VERSO duplica as abas (`ProdutoPage.tsx:420-440`); "325 ml" como pílula escura; "PREÇO UN." em caixa-alta; preço duas vezes. Aviso de imagem pequena não bloqueia (seção 7, D-13). Layout 3 colunas padrão com coluna esquerda flutuando (`ProdutoPage.module.css:106-113, 538-577`). Seta curva decorativa de giro. Heading "Passo 1 de 3" repete o stepper.

### 6.3 Carrinho + checkout `/carrinho`

**P0**
- **Pix grava PAGO sem cobrança**: `enviarPedido.ts:6-10` (A cita `:9-12`) "TEMPORÁRIO ... registrarPixPago", chamado em `CarrinhoPage.tsx:132-148`; tela final promete "Pedido realizado!" (`:386`). (C P0, A P1; D1; seção 7, D-01)
- **Cartão = beco sem saída com selo de sucesso**: `CarrinhoPage.tsx:150-154` ("Pedido revisado! ... próxima etapa do projeto"); descrição promete "ambiente seguro do Mercado Pago" (`EtapasCheckout.tsx:257`). (C P0, A P1; seção 7, D-02)

**P1**
- **A arte do cliente não aparece** na sacola nem no resumo (T16). `ItemSacola.tsx:28-30`, `CarrinhoPage.tsx:263-265`. (C)
- "Personalizado sem personalização" (`ItemSacola.tsx:48`; resumo `CarrinhoPage.tsx:272`). (C)
- **Total engana**: "Entrega: A calcular" mas o Total soma só produtos (`CarrinhoPage.tsx:159-162,232,296`); rótulo "Subtotal" até haver frete. (C P1, A P2; seção 7, D-04)
- Observação do cliente cortada em 2 linhas sem expandir (`ItemSacola.module.css:111-118`, `ItemSacola.tsx:51-55`); é instrução de produção. (C P1, Ap M5)
- Aprovação de arte pelo cliente não aparece no checkout (seção 7, D-05). (C)
- Subtotal enviado pelo front (`enviarPedido.ts:~49`); backend deve recalcular (não verificado no backend). (A P1; seção 7, D-03)

**P2**
- **CTA duplicado no mobile**: `.confirmarDesktop {display:none}` (`CarrinhoPage.module.css:427-431, 479-481`) perde para `Button.module.css:5` (`.botao{display:inline-flex}`); computado `flex` em 390. Fix: `.resumo .confirmarDesktop{display:none}` ou render condicional. (C, Ap High; D12)
- Numeração incoerente "01 / 02" x etapas 1-2-3 (`CarrinhoPage.tsx:177-179` x `EtapasCheckout.tsx:29-32`); contador também na sacola vazia (`:177-193`); "01" em rosa 4,0:1. (C, Ap High)
- `textoFrete` ignorado, `"A calcular"` fixo (`CarrinhoPage.tsx:232`); "Grátis" de retirada em duas fontes. (C)
- Fio de tinta consome 64px de largura no mobile e a coreografia custa ~1,5-1,9 s; foco só após 900 ms (`CarrinhoPage.tsx:102-104`; `EtapasCheckout.module.css:160-177`). (C, Ap M7; D8)
- Sem resumo de erros (9 mensagens de uma vez; foco só no primeiro, `CarrinhoPage.tsx:120-130`); endereço inteiro aparece de uma vez (~900px). Fix: "Faltam N campos" `role="alert"`, pedir só o CEP primeiro. (C, Ap M2)
- Pós-pedido: dois botões primários iguais (`CarrinhoPage.tsx:388-393`); promete e-mail sem garantia (`:387`); tela mais emocional do funil reaproveita `.vazia`. (C, Ap)
- Toast cobre o texto sob o botão; erro crítico de envio Pix em toast efêmero (`CarrinhoPage.tsx:141-145`). (C)
- Foco perdido ao remover item e ao concluir (`CarrinhoPage.tsx:112-118,136-138,382-395`; `ItemSacola.tsx:87`). Campos obrigatórios sem indicação (`EtapasCheckout.tsx:~270`; `Field.tsx:52`). `h3` sob `h1` sem `h2` (`ItemSacola.tsx:41`). Etapa 3 nunca marca concluída (`EtapasCheckout.tsx:~68`). (A)
- Cores por etapa (azul/verde/roxo) e verde colidindo com sucesso (`EtapasCheckout.module.css:81,119-129`, `CarrinhoPage.module.css:222`). (Ap M1)
- Rótulos de ação variam: "Confirmar sacola" → "Confirmar" → "Finalizar pedido" → "Finalizar e pagar com cartão" (`CarrinhoPage.tsx:240`); "A calcular" quebra de linha no mobile (`EtapasCheckout.module.css:361-367`/`:381-386`). Placeholder do WhatsApp a ~4,0:1 (`Controle.module.css:18-21`). (Ap)
- Alvos: logo 124x34, nome do item 231x19, selo "25" sobre o ícone; texto 11px (`CarrinhoPage.module.css:353`). (C, A)

**P3**
- Garantias do Resumo (T15). `sessionStorage` guarda nome/e-mail/endereço a cada tecla (`CarrinhoPage.tsx:60-66`; limpar ao concluir). Quantidade 24 sem faixa de preço/prazo (fora de escopo, seção 7 D-18). Total duplicado. Sem dark mode. Faixa "Sacola confirmada" repete itens/total (`CarrinhoPage.tsx:223-251`). `.totalForm` só no mobile: no desktop o CTA da fase 2 fica longe do total (`CarrinhoPage.module.css:469-472`). `env(safe-area-inset-*)` lateral e `padding-bottom` fixo de 88px na barra.

### 6.4 Pedido público `/pedido/:token`

**P0**
- **`AGUARDANDO_APROVACAO` quebra o h1** (vazio): `PedidoPage.tsx:12,22-27`; backend em `orders.service.ts:74`, `schema.prisma:18` e `features/orders/statusPedido.ts:11-17` tem 5 status. Fix: T09. (C P0, Ap Critical)
- **Falha de rede/500 vira "Pedido não encontrado"** (`PedidoPage.tsx:45`, `.catch` único). Com o backend fora do ar, todo link válido diz que o pedido não existe. Fix: só 404 de `ErroApi.status` (`lib/api.ts:12-19`) é "não encontrado"; resto = "Não conseguimos carregar agora" + "Tentar de novo" + WhatsApp. (C P1, A P1, Ap Critical)

**P1**
- Sem linha do tempo/progresso; `statusHistory` e `paymentStatus` já vêm da API (`orders.service.ts:71-91`) e são ignorados. `PedidoPage.tsx:68-91`. (C, A, Ap)
- Pagamento invisível: Pix pendente/expirado parece "Pedido recebido". (C, A P2, Ap)
- Sem suporte (WhatsApp). (C, A P2, Ap M5)
- Botão do carrinho do cabeçalho morto (`PedidoPage.tsx:54`). (A P1, Ap M1)

**P2**
- Estado inválido pobre (`PedidoPage.tsx:58-66`). Itens sem personalização/arte (`:75-85`; backend não devolve, `orders.service.ts:78-86`; seção 7, D-10). Entrega/retirada sem endereço/horário/previsão (`:72-74`). Carregando só texto, sem `role="status"`/skeleton (`:56`). Total sem composição subtotal/frete/forma de pagamento (`:86-89`; `ROTULO_METODO` existe). Sem foco/anúncio ao carregar; sem refetch. Logo 124x34. Container 40rem desalinhado com o cabeçalho (T19). Quebras feias no mobile: "Rosa ·" / "500ml" (`PedidoPage.module.css:35-41`), "e-" / "mail" (`:73`). Sem `noindex`.

**P3**
- `key={i}` (`:77`); `centavos =(` e `to="/catalogo" >` (`:29,:62`, prettier); fallback `rgb(0 0 0/.1)` (`PedidoPage.module.css:32,40`); `--cor-status-*` não usados; "Avisamos por e-mail" aparece em ENTREGUE; pedido sem itens mostra lista vazia; hierarquia: nº do pedido pequeno e cinza, H1 de 48px/800 domina; sem data, sem copiar/compartilhar link; `<title>` fixo no index.

### 6.5 Login admin `/admin/login`

**P1**
- **"Esqueci a senha" é link morto** (`href="#"`, `LoginPage.tsx:144`). Fix: remover ou texto "Fale com a administração" (seção 7, D-12). (C, A, Ap: 3/3)
- Mensagem de erro crua de `err.message` (`LoginPage.tsx:35-37`); sem tratamento de rede/5xx/429. Fix: 401 → "E-mail ou senha incorretos"; rede → "Sem conexão com o servidor". (C P1, Ap Low, A P3)
- Foco se perde após falha: botão `disabled` solta o foco; `activeElement = BODY` (`LoginPage.tsx:30-39,171`). Fix: `aria-disabled`, e devolver foco à senha (`senhaRef.current?.select()`). (A P2, Ap High; C só cita "foco não vai ao campo errado")

**P2**
- Campos sem `aria-invalid`; `aria-describedby` aponta ao container geral (`LoginPage.tsx:79,98`); `noValidate={false}` (`:64`) deixa balão nativo em idioma do SO; validar em pt-BR por campo. (C, A, Ap)
- Foco dos inputs só por borda/box-shadow com `outline:0` (`LoginPage.module.css:140,155`): some em forced-colors. (A)
- Fonte 15px nos campos (`LoginPage.module.css:139,159`): zoom no iOS; usar 16px. (Ap)
- Rodapé quebra em 2 linhas no 390px (`LoginPage.module.css:301-321`). (C, A, Ap)
- Deep link `state.de` perdido (`LoginPage.tsx:35` navega fixo para `/admin`; `RotaProtegida.tsx:17`, `RotaSoVisitante` `:28`). Não validado em runtime. (A)
- Título genérico e sem `noindex`. Campos editáveis durante o envio (`readOnly`). Excesso de adereços (T-slop 27). (A, Ap, C)

**P3**
- Cores hardcoded (T12); sem `color-scheme`; `.rotulo` órfão; `noValidate={false}` e `aria-live="assertive"` redundantes; import Plex Mono 500 sem uso (`LoginPage.tsx:4`); fontes 11-13px; placeholders que duplicam rótulo; `.rotulo` e "voltar"; "Mostrar senha" comunica estado duas vezes (`LoginPage.tsx:103-104`); `spellCheck`/`autoCapitalize`/`enterKeyHint` ausentes; salto de layout de 30px ao aparecer o erro; "Manter conectado" sem duração; gota genérica no lugar da logo; RotaSoVisitante devolve `null` (flash vazio, `RotaProtegida.tsx:26`); "Acesso da equipe..." poderia orientar cliente perdido.

### 6.6 Admin: Visão geral `/admin`

**P1**
- "Sair" do menu não desloga (T03). (C, A, Ap)
- "Precisa de atenção" renderiza só o título sem alertas (`VisaoGeralPage.tsx:124-140`). (C, A, Ap)
- Menu só com ícones e mobile em faixa de 12 ícones (T04). (C, Ap; A P2)

**P2**
- Sino leva a âncora que não recebe foco (`CabecalhoAdmin.tsx:67`, `VisaoGeralPage.tsx:125`; `ScrollRestoration` `LayoutAdmin.tsx:17` pode brigar com o hash). Contagem = nº de tipos de alerta, lida como "N notificações" (`VisaoGeralPage.tsx:45`, `CabecalhoAdmin.tsx:69`); Ap sugere renomear "Pendências". (A, Ap)
- Badge do menu a 3,9:1 (`NavAdmin.module.css:142-151`). (A)
- Cabeçalho mobile longo (~280-330px antes do primeiro dado); KPIs em coluna única (~480px) (`CabecalhoAdmin.module.css:142+`, `VisaoGeralPage.module.css:81-90`). Fix: ícone de busca que expande, avatar com menu, KPIs 2x2. (C, Ap)
- Placeholder da busca truncado "cliente o" (`CabecalhoAdmin.tsx:56`, `CabecalhoAdmin.module.css:36`). (C, Ap, A estados)
- Gráfico: tooltip fixo no pico, linha achatada, ~80px de espaço morto (`GraficoVendas.tsx:59`). Rosca 5 x 1 com legenda de zeros (`RoscaStatus.tsx`). KPIs com apoio fraco ("Sem vendas em outubro para comparar", `VisaoGeralPage.tsx:107`). Coluna Prazo = "—" (`FilaProducao.tsx:10,77-79`). Fila no mobile desalinhada. (C, Ap)
- Carregando sem skeleton/CLS; `role="status"` vazio (`VisaoGeralPage.tsx:72-85,82,96`). Alvo do seletor 36px (`VisaoGeralPage.module.css:11,47`). (A)
- Perfil fixo (`CabecalhoAdmin.tsx:76-84`). Contraste/tamanho 12-13px (`VisaoGeralPage.module.css:123-127,199-203`; `NavAdmin.module.css:77-80`). (C, A, Ap)

**P3**
- Segmentado "Novembro" ambíguo (`VisaoGeralPage.tsx:43`: usar "Este mês"); hover e ativo juntos no menu; sem "atualizado há X"; `#fff`/raios/outline (T12); h2 por KPI (`VisaoGeralPage.tsx:105`); rosca só reage a ponteiro (`RoscaStatus.tsx:141-142`); `AbortController` ausente (`useVisaoGeral.ts:31,77,83`); `GraficoVendas.tsx:55` `setState` em todo `ResizeObserver`; comentário velho (`LayoutAdmin.tsx:6-10`); data congelada (`VisaoGeralPage.tsx:37`); "aside" para conteúdo principal; rosa significando faturamento, marca, badge e "Em produção" (T07).

### 6.7 Admin: Pedidos `/admin/pedidos`

**P1**
- **"Baixar arte HD" sempre `disabled`** (`FichaPedido.tsx:103-108`), explicação só em `title` (não aparece em toque nem em botão desabilitado). Fix: rota autenticada de download; texto visível enquanto indisponível. (C P0, A P1, Ap High; D6; seção 7, D-06)
- **Lista não escala**: `limit=100` fixo, filtro/busca no cliente (`usePedidos.ts:6,26`; `PedidosPage.tsx:37-53`); do 101º em diante some sem aviso; cada item é um tab stop (100 Tabs). Fix: paginação/"carregar mais" e filtro no servidor, ou "Mostrando 100 de N". (C, A, Ap)
- **Lista não serve para triagem**: faltam prazo, tipo de entrega, nº de itens, valor, produto x qtd, sinal de arte/aprovação; sem grupos (`ListaPedidos.tsx:92-101`; `PedidosPage.tsx:11-22`). (C, Ap)
- **Avançar status sem confirmação/desfazer** (T11). `FichaPedido.tsx:157-169,265-276`. (C, A, Ap)
- **Busca duplicada e contraditória** (T15). (A P1, Ap High)
- Checklist em `localStorage` (`FichaPedido.tsx:21-46`) (seção 7, D-07). (C P1, A P2, Ap Medium)
- Arte não aparece (ícone genérico, `FichaPedido.tsx:58-61`). (C P2, Ap High)

**P2**
- Filtro por `<select>` sem contagem por status (`ListaPedidos.tsx:48-68`; `ListaPedidos.tsx:57-69`). (C, Ap)
- Estados: "Carregando…" em texto, vazio sem orientação e duplicado (`ListaPedidos.tsx:71,82`, `PedidosPage.tsx:94`). (C, A, Ap)
- Ficha sem endereço de entrega quando `ENVIO` (`FichaPedido.tsx:178-191`; tipos têm `shippingFee`, `addressCity`, `addressState`, `tipos.ts:67-71`). (C, Ap)
- `<dl>` com 8 linhas incl. ruído ("Observação: Nenhuma", "Produção direta") (`FichaPedido.tsx:66-101`). (C)
- Auto-seleção do primeiro pedido (`PedidosPage.tsx:56`): ficha troca sozinha em filtro/busca, pode manter ficha de item fora da lista; no mobile monta escondida e faz GET (`PedidosPage.module.css:23-30`). (C, A #17, Ap)
- Sem atualização automática (`usePedidos.ts:24-32`); refetch duplo (`FichaPedido.tsx:140`). (Ap, A)
- Semântica: sem `<table>`/cabeçalhos; nome acessível sem pausas (`ListaPedidos.tsx:87-101`). Foco perdido ao abrir/voltar no mobile (`PedidosPage.tsx:92`). Etapas cortadas no 390 ("Entregue" some, `FichaPedido.module.css:84-100`, `:95` min-width 96px). Rodapé sticky cobre "O que produzir" (`FichaPedido.module.css:294-305`). (A, Ap)
- Fontes 11-12,5px (T06). `aria-live` (T10). Sem sticky/altura própria na lista (`PedidosPage.module.css:3-5`). (C)

**P3**
- Rail de 1440px sem tooltip; checkbox 18x18; `Á_VISTA`; histórico só pill + data (falta origem/autor); `<time datetime>`; `<title>` fixo; WhatsApp sem normalizar (T18); `Pronto` "Sem pagamento" agrupa falho/expirado/reembolsado; "Arte aprovada · iniciar produção" mistura dois verbos; duplicação de `statusPedido` (T09); sem atalhos de teclado de fila; checklist de 5 itens iguais para todo produto (C).

### 6.8 Admin: Fila de produção `/admin/producao` (só código)

**P1**
- Avançar status irreversível sem confirmação, dispara e-mail (T11). `FichaProducao.tsx:161-164`, `:85-97`. (C P1, A P2, Ap High)
- **Aprovação de arte é beco sem saída**: `FichaProducao.tsx:368-372` diz "Envie a prova antes de produzir" mas não há ação; só `wa.me` no cabeçalho (`:109`); "Enviar arte para aprovação" só muda status (`features/orders/statusPedido.ts` `rotuloAcao`). (C P1, Ap Medium; seção 7, D-05)
- **Ação principal fora do alcance no celular**: botão depois de arte e personalização (`FichaProducao.tsx:152-177`; `FichaProducao.module.css:176-189, 485+`), ~1000px de rolagem (estimado, não medido). Fix: barra fixa no rodapé em <= 820px com `safe-area-inset-bottom`. (C, Ap High)
- `aria-live` no artigo (T10). (C, A)
- **Busca sem resultado mostra "Fila zerada"** (falso) (`FilaProducaoPage.tsx:41,145-152`). (A P1)
- Fila plana sem triagem por status/prazo; status em 13px cinza na 3ª linha (`FilaProducaoPage.tsx:101-130,123`; `useFilaProducao.ts:12`). Fix: chips com contagem ligados a `?status=`; atrasados primeiro. (C P2, Ap High)
- Preview sempre caneca ("Na caneca", legenda "dá a volta", `FichaProducao.tsx:246,256-271,279-280`; css `:302-351`). (C P2, A P2, Ap High)
- Rosa com 7 significados; pedido em produção selecionado = rosa sobre rosa (T07; `FilaProducaoPage.module.css:120-122,162-164`; `FichaProducao.module.css:347,349`). (Ap High)

**P2**
- Sem atualização automática (`useFilaProducao.ts:21-29`). Alerta falso de observação (`FichaProducao.tsx:357-360`). Downloads sem hierarquia, "Design (JSON)" é jargão (`:285-308`); `title` em botão `disabled` (`:292,304`). Módulos de status duplicados (T09). Foco perdido ao abrir/voltar (`FilaProducaoPage.tsx:60-61,133-138`). Alvos 32/36px (T02). Contato do cliente com pouca affordance (`FichaProducao.module.css:64-72`). Cores fora dos tokens (T12). Prazo atrasado só por cor+texto; "Atrasado" sem ícone (`FilaProducaoPage.module.css:162-172`). Tabela do card-resumo vira `display:block` no container query e perde semântica (`FilaProducao.module.css:183-244`). `wa.me/55` (T18). Margens negativas `-28px -32px -48px` e `100svh` acopladas ao `LayoutAdmin` (`FilaProducaoPage.module.css:10,14-24,232`). Sem paginação (`FilaProducaoPage.tsx:29-38,102`). (C, A, Ap)
- Hierarquia achatada: negrito 600-800 em tudo; texto da personalização com o mesmo peso que "Variação" (`FilaProducaoPage.module.css:44,50,152,157,178`; `FichaProducao.module.css:46,52,137,160,225,402`). Status mostrado 3 vezes (`FichaProducao.tsx:116-133`). (Ap)

**P3**
- Contraste de `--cor-texto-mudo` em etapa futura (`FichaProducao.module.css:137-140`); barra vazia a ~1,3:1 e âmbar 2,27:1 (`:130`; `FilaProducao.module.css:131`). `ETAPAS_FILA = 3` sem distinguir "aguardando" (`features/admin/statusPedido.ts:14,17,22`). "Fila zerada" sem próximo passo. `ativoId` com `?pedido=` fora da fila mostra "Sem prazo" enganoso (`FilaProducaoPage.tsx:41`, `FichaProducao.tsx:354`). `URL.revokeObjectURL` logo após `click()` (`FichaProducao.tsx:230-231`). Imagens sem `width/height` e `.catch(() => undefined)` silencioso (`:198-208,254,261`). `aria-current="true"` em vez de `"page"` (`FilaProducaoPage.tsx:110`); `<aside>` para conteúdo principal (`:63`). Linhas do widget sem link para `?pedido=` (`FilaProducao.tsx:55-82`), `key={numero}`. Título h1 (22px) menor que h2 do cliente (26px). "há 3 dias" no atraso. Chips de item sem indicar item sem arte final (`FichaProducao.tsx:138-146`). Em erro, lista antiga continua junto do alerta (`useFilaProducao.ts:25`).

### 6.9 Telas de estado

#### 404 (`NaoEncontradoPage`)
**P1:** beco sem saída: sem cabeçalho/menu/carrinho/busca, logo sem link (`NaoEncontradoPage.tsx:10-14`). (C P1; A P3, Ap Medium)
**P2:** copy genérica e "continue de onde parou" sem retomar nada (`:13`); layout à esquerda com ~65% vazio (`NaoEncontradoPage.module.css:2-11`); caneca de 120px apagada e logo JPG com fundo off-white visível (`PecaEmBranco.module.css:3`); `/admin/xyz` cai na 404 da loja (`routes/index.tsx:85`). Sem rota para `/pedido/:token` quebrado. (C, A, Ap)
**P3:** sem WhatsApp; CTA em caixa-alta; `min-height:100svh` com respiro grande (`NaoEncontradoPage.module.css:6-9`); 401 no console.

#### Admin em construção (`EmConstrucaoPage`)
**P1:** 8 de 11 itens levam à tela vazia sem sinal (`navegacao.ts:50-53`, `routes/index.tsx:61-67`) (T04); "Esta tela ainda vai ser desenhada" (`EmConstrucaoPage.tsx:10`) (T17). (C, A P2, Ap High)
**P1 (mobile, medido pelo A):** vão de ~190px entre menu e título (`LayoutAdmin.module.css:1-8`): `align-content: flex-start`.
**P2:** copy sem utilidade (`EmConstrucaoPage.tsx:11-18`); cartão genérico sem hierarquia (`EmConstrucaoPage.module.css:1-11`); menu mobile rola sem pista (`NavAdmin.module.css:191`); link "Voltar" 22px (`EmConstrucaoPage.module.css:22-25`).
**P3:** px fixos (`:3-25`), `#fff` em `CabecalhoAdmin.module.css:64,85,157`; "Sair" duplicado com o mesmo nome acessível; busca do cabeçalho truncada.

---

## 7. Itens que NÃO são só design e precisam de decisão do Gabriel

Regra do CLAUDE.md respeitada: **nada aqui propõe criar, alterar ou rodar schema, migration, seed ou escrita em banco.** A coluna "Toca o banco?" diz se a correção provavelmente envolve schema (nesse caso, **parar e perguntar**) ou só código/regra. "Verificar" = os relatórios não confirmaram.

| ID | Decisão | O que os relatórios encontraram | Opções | Toca o banco? |
|---|---|---|---|---|
| D-01 | **Pix**: hoje grava PAGO sem cobrança | `enviarPedido.ts:6-12` ("TEMPORÁRIO", `registrarPixPago`); `CarrinhoPage.tsx:132-148`. Cliente não vê chave/QR; pedido cai na fila sem pagamento. Viola o CLAUDE.md. | (a) Pedido PENDENTE + tela com instruções Pix, só webhook marca PAGO; (b) ocultar Pix em produção por flag até o gateway. Gateway sugerido no CLAUDE.md: Mercado Pago. | Verificar: PENDENTE e `paymentStatus` parecem já existir (o público devolve `paymentStatus`); não propor schema. |
| D-02 | **Cartão**: beco sem saída com selo de sucesso | `CarrinhoPage.tsx:150-154`, `EtapasCheckout.tsx:234-241,257`. | Esconder ou "Em breve" até a integração; nunca aviso de sucesso. | Não. |
| D-03 | **Preço vindo do cliente** | `enviarPedido.ts:~49` envia `subtotal` do navegador (preço mock/localStorage). Backend não auditado. | Backend recalcula a partir de produto/variação e ignora o valor do cliente. | Não (lógica de backend); confirmar. |
| D-04 | **Frete na v1** | CLAUDE.md lista "cálculo de frete" na v1 e "Entrega tb" como resposta, mas a integração diz "layne faz o frete". Hoje: "A calcular", total soma só produtos (`CarrinhoPage.tsx:159-162`). Há módulo `shipping-zones` no backend [inferência pelo git status]. | (a) Calcular (zonas por CEP/Melhor Envio); (b) "Total dos produtos + frete combinado após o pedido", dito uma vez só. Unificar os 3 textos ("A calcular", aviso, rodapé). | Não para rótulo; frete real: verificar. |
| D-05 | **Aprovação de arte pelo cliente** (decidida: opcional, escolha do cliente) | Falta o fluxo ponta a ponta: toggle no produto (`ProdutoPage.tsx:223` `extras`), escolha visível/editável na sacola, ação do cliente na página pública (hoje nem rótulo para o status), "Enviar prova" na fila (`FichaProducao.tsx:368-372`), bloquear "Iniciar produção" com aprovação pendente. | Definir: como o cliente aprova (link/botão na página pública), se a prova é gerada/enviada pelo sistema ou por WhatsApp, quanto tempo espera. | [inferência] Provavelmente não: o admin já usa `wantsArtApproval` e o status `AGUARDANDO_APROVACAO`. **Se exigir campo novo, parar e perguntar.** |
| D-06 | **Download da arte** | `FichaPedido.tsx:103-108` desabilitado; `FichaProducao` oferece PNG/JPEG/PDF/JSON quando há `arteHd`. Último commit: "arte do editor 2D até a Fila de produção (R2)". | Ligar rota autenticada de download na ficha de Pedidos; unificar com a Fila; política de limpeza/retenção das artes (CLAUDE.md). | Não (rota + storage); confirmar. |
| D-07 | **Checklist da bancada em `localStorage` x compartilhado** | `FichaPedido.tsx:21-46`. Três pessoas, mesmo login, aparelhos diferentes: estado diverge e se perde. | (a) Só aviso visível "Marcações salvas só neste aparelho"; (b) persistir no backend e ligar "Embalado" a "Marcar como pronto"; (c) gerar por tipo de produto ou remover. | **Sim, em (b): parar e perguntar** (envolve schema). |
| D-08 | **Categorias sem produto / acessórios / produtos não personalizáveis** | Capinhas e Carregadores com 0 produtos, Embalagens 0-1 (mock em edição); `SecaoAcessorios` some; `ProdutoProntoPage` inalcançável (`produtos.ts:291`). CLAUDE.md: "aguardando confirmação de todos os produtos" e "todos são personalizáveis?". | Tirar chips e seção juntos, ou cadastrar os produtos. | **Sim se for cadastrar produtos (dados)**; ocultar chips é só front. |
| D-09 | **Desfazer/voltar etapa e e-mail** | Cada avanço envia e-mail (`usePedidos.ts:79-85`); não há "voltar etapa". | Toast "Desfazer" com e-mail atrasado/cancelável ~8 s, ou confirmação só nos passos finais; backend precisa aceitar regressão. | Verificar (regra de transição). |
| D-10 | **Dados na página pública do pedido** | Falta miniatura/personalização/aprovação, endereço/horário de retirada, previsão, composição do total (`orders.service.ts:78-86`). Já vêm `paymentStatus` e `statusHistory`. | Ampliar o `select` público sem dados pessoais; definir endereço e horário da loja. | O `select` é backend, não schema (Ap); confirmar. |
| D-11 | **Pedido pendente de pagamento** | Pix pendente parece "Pedido recebido". | Mostrar "Aguardando pagamento" e permitir pagar. | Não. |
| D-12 | **Login compartilhado, "Esqueci a senha"** | Link morto; sem fluxo de reset; equipe usa o mesmo login (CLAUDE.md). | Remover ou "peça à Layne redefinir"; avaliar contas individuais (também resolveria "quem mudou o status" no histórico). | **Sim para contas individuais** (usuários); **parar e perguntar**. |
| D-13 | **Imagem de baixa resolução** | Hoje só avisa ("40x40 px, pode sair borrada") e permite comprar (A produto P3 #9). CLAUDE.md pede "validar tamanho mínimo". | Bloquear, ou avisar e exigir confirmação. | Não. |
| D-14 | **Editor 2D: biblioteca e valor** | CLAUDE.md prevê Fabric.js/Konva; a implementação é própria (`EditorArea`, `PosicionadorEstampa`). "Valor do editor a definir"; "não expandir escopo sem alinhar". | Decidir se manipulação direta (handles, pinça) entra no valor já acertado. | Não. |
| D-15 | **Telas do admin que ainda são "em construção"** | Produtos, Estoque, Templates (todos v1), importação CSV/XLSX, Frete, E-mails. | Priorizar e comunicar prazo (CLAUDE.md: prazo "10dez"). Enquanto isso, esconder do menu ou "Em breve". | Não para o menu; as telas, sim: **só quando o Gabriel pedir**. |
| D-16 | **Prazo de produção** | Coluna Prazo = "—" em todos os pedidos (`FilaProducao.tsx:10,77-79`). De onde vem o prazo? | Definir regra de prazo; até lá esconder a coluna. | Verificar. |
| D-17 | **Faixa de preço/desconto por quantidade** | Quantidade 24 sem preço por faixa (C carrinho #20). | Fora da v1? ("Fora da v1: cupons...") alinhar antes. | Provável. |
| D-18 | **WhatsApp de suporte** | Ausente na 404, pedido (erro) e em "em construção"; número e texto padrão não definidos. CLAUDE.md: botão de suporte sim, nunca fluxo de pedido. | Definir número e mensagem (`?text=Pedido #N`). | Não. |
| D-19 | **DESIGN.md desatualizado** | Contradiz as recomendações em: pílulas (D10), caixa-alta em labels (D11), selos amarelo/roxo (D9), preço rosa (D7), sombra de ação (item 31). Marcado como SEED. | Decidir a direção "gráfica premium" e re-rodar o documento (`$impeccable document`, que não existe: atualizar à mão). | Não. |
| D-20 | **Logo e fotos finais** | Gota genérica no login; logo JPG com fundo off-white na 404; placeholders de IA no hero. Cliente enviará a logo (DESIGN.md pede SVG, compacta, ícone, monocromática). | Esperar o material e substituir. | Não. |
| D-21 | **Dark mode** | Decisão de produto (T08). | Registrar "só claro" como intencional, ou liberar para o painel. | Não. |

---

## 8. Plano de ação priorizado em ondas

Esforço: **P** < meio dia; **M** meio a 2 dias; **G** > 2 dias. Dependências: D-xx = decisão da seção 7; Txx = problema transversal.

### Onda 1: quick wins e correções P0/P1 sem decisão de produto (alvo: antes de qualquer demo ao cliente)

| # | Ação | Telas | Esforço | Depende de |
|---|---|---|---|---|
| 1.1 | `PedidoPage`: usar `STATUS_PEDIDO` compartilhado (cobre `AGUARDANDO_APROVACAO`, fallback "Em andamento"); separar 404 de erro de rede com "Tentar de novo"; `role="status"` e foco no h1 | Pedido | M | T09 |
| 1.2 | Cartão: ocultar ou "Em breve", trocar copy de bastidor; rótulo "Subtotal"/"Total sem frete" e passar `textoFrete` | Carrinho | P | D-02, D-04 (default seguro) |
| 1.3 | Corrigir CTA duplicado no mobile (`.resumo .confirmarDesktop`) | Carrinho | P | |
| 1.4 | "Sair" do menu admin → "Ver loja"; logout único no avatar | Admin | P | T03 |
| 1.5 | "Precisa de atenção" com estado vazio positivo; condicionar "Fila zerada" a `pedidos.length === 0` | Visão, Fila | P | |
| 1.6 | `align-content: flex-start` em `LayoutAdmin.module.css .raiz`; `path:'*'` com 404 do painel; selo "Em breve" nos itens de `TELAS_EM_CONSTRUCAO`; remover contadores de telas inexistentes; texto "Disponível em breve" | Admin, Estados | P | D-15 |
| 1.7 | Login: remover "Esqueci a senha"; mapear erros (401/rede/429); `aria-invalid`, `aria-disabled` e foco pós-erro; `noValidate` com validação pt-BR; fonte 16px; rodapé `nowrap` | Login | M | D-12 |
| 1.8 | Catálogo: ocultar chips de categoria sem produto + contagem; mensagem de vazio "Ainda não temos produtos em X" | Catálogo | P | D-08 |
| 1.9 | Contraste: `.adicionar`, links do editor e badge do menu para `--cor-acao`; "01" removido com o contador | Produto, Admin, Carrinho | P | T07 |
| 1.10 | Hit-area 44px nos componentes compartilhados (`CabecalhoLoja`, `Swatches`, `Button compacto`, link do nome na sacola, controles do produto, seletor de período, `.itemChip`, `.visao`) | Loja e admin | M | T02 |
| 1.11 | Prévia sticky/compacta no mobile do produto | Produto | M | |
| 1.12 | Produto: observações visíveis no Fácil, contador/aviso no nome, CTA conforme progresso ("Personalizar"/"Adicionar · R$"), remover cor duplicada | Produto | M | |
| 1.13 | Não chamar `/auth/me` fora do admin (mover `AuthProvider`) | Todas | P | T01 |
| 1.14 | `aria-live` fora do `<article>`; `role="status"` pequeno | Pedidos, Fila | P | T10 |
| 1.15 | Hero: alinhar ao container, line-height/margem do título; 404 centralizada com peça maior e link no logo | Catálogo, Estados | P | T19 |
| 1.16 | Fontes mínimas 12px (tokens `--texto-xs`) | Todas | M | T06 |
| 1.17 | `wa.me` normalizado (55) nas fichas | Admin | P | T18 |

### Onda 2: o que depende de decisão ou de backend (alvo: fechamento da v1)

| # | Ação | Esforço | Depende de |
|---|---|---|---|
| 2.1 | Pix com PENDENTE + webhook; cartão real; backend recalcula preço | G | D-01, D-03 |
| 2.2 | Fluxo de aprovação de arte ponta a ponta (toggle, sacola, ação do cliente, prova na fila, bloqueio de produção) | G | D-05 |
| 2.3 | Download de arte HD na ficha de Pedidos + miniatura da arte em sacola, resumo, pedido público, ficha e fila | G | D-06, D-10 |
| 2.4 | Linha do tempo no pedido público (`statusHistory`, `paymentStatus`, instrução de retirada, WhatsApp) | M | 1.1, D-10, D-11, D-18 |
| 2.5 | Manipulação direta no editor (handles, pinça, travar giro, abas Texto/Cor/Posição/Camadas) | G | D-14 |
| 2.6 | Desfazer/confirmar mudança de status; "voltar etapa" | M | D-09 |
| 2.7 | Pedidos: paginação/filtro no servidor, linha rica (prazo, tipo, qtd, valor, sinal de arte), chips de status com contagem, unificar busca | G | |
| 2.8 | Fila: agrupar por status/prazo, polling/refetch, barra de ação fixa no mobile, preview por produto, downloads enxutos | G | D-16 |
| 2.9 | Unificar `statusPedido`/`codigo` em um módulo | M | T09 |
| 2.10 | Navegação do admin: sidebar com rótulos, tab bar inferior no mobile, cabeçalho mobile enxuto | M a G | T04 |
| 2.11 | Gestão de foco (remover item, concluir pedido, abrir/voltar, sino, h2 da ficha) | M | T13 |
| 2.12 | Telas v1 do admin (Produtos, Estoque, Templates, importação) | G | D-15: só quando o Gabriel pedir |
| 2.13 | Frete real | G | D-04 |
| 2.14 | Resumo de erros e CEP-primeiro no checkout; pós-pedido com primário/secundário e número grande | M | |

### Onda 3: identidade e anti-slop (polimento)

| # | Ação | Esforço | Depende de |
|---|---|---|---|
| 3.1 | Visão geral: fila como herói, KPIs em faixa sem pastilha e acionáveis, barras no lugar da área, funil no lugar da rosca, tooltip só em hover | M a G | |
| 3.2 | Tokens de status próprios; seleção neutra; atraso em `--cor-erro`; "Em produção" fora do rosa | M | T07 |
| 3.3 | Sentence case nos botões e rótulos; caixa-alta em 1 nível | M | D-19 |
| 3.4 | Ficha como "ordem de serviço" (prova grande sobre xadrez, código LAY-n, régua de impressão) | G | 2.3 |
| 3.5 | Poda do login (uma assinatura), logo oficial, sombra dura só no botão | P | D-20 |
| 3.6 | Checkout: fio leve no mobile, marcadores em rosa único, coreografia <= 700 ms, foco imediato | M | D8 |
| 3.7 | Catálogo: ritmo da grade (card destacado, faixa editorial), CTA preenchido no mobile, nome/preço (D7), fotos reais no hero | M | D-20 |
| 3.8 | Cartão "em construção" e 404 na mesma linguagem (peça tracejada, marcas) | P | |
| 3.9 | Tokenizar cores/raios/px do admin e login; remover fallbacks; `color-scheme` | M | T12 |
| 3.10 | SEO e bundle: `meta description`/`canonical`, `noindex` em login/pedido, `lazy` nas rotas v1-v5 e no editor/3D | M | |
| 3.11 | Atualizar o DESIGN.md com a direção "gráfica premium" | P | D-19 |
| 3.12 | Dark mode (se aprovado) | G | D-21 |

Caminho crítico [inferência]: 1.1 e 1.2 destravam a honestidade do pós-compra; 2.1 e 2.2 são os maiores riscos de prazo; 2.3 serve a três telas ao mesmo tempo (maior retorno por esforço de backend).

---

## 9. Checklist de verificação visual pendente

Reabrir no navegador (1440 e 390, e 320 onde indicado) com o backend em `localhost:3000` no ar e as credenciais de dev do `backend/.env`. Nenhuma verificação deve escrever no banco (não enviar pedido real; usar gateway sandbox quando existir).

**Fila de produção (nenhum relatório viu renderizada)**
- [ ] Lista e ficha em 1440 e 390; barra de ação fora do alcance no mobile (altura real até o botão).
- [ ] Sticky `100svh` e margens negativas: rolagem dupla com o header do admin; `LayoutAdmin` com padding diferente.
- [ ] Caixa amarela de observação vazia; faixa lateral de 4px; rosa sobre rosa no item selecionado.
- [ ] Preview de caneca em produto que não é caneca; legenda "dá a volta"; downloads PNG/JPEG/PDF/JSON, botões desabilitados e `title`.
- [ ] Busca sem resultado x "Fila zerada"; atrasados; coluna Prazo; tabela do card-resumo no container query estreito.
- [ ] Alvos reais de `Button tamanho="compacto"`, `.itemChip`, `.visao`; contrastes das etapas e do âmbar.

**Admin: Pedidos (só o A viu)**
- [ ] Confirmar na tela: grupos/ordem, ficha trocando sozinha ao filtrar, aviso de 100 pedidos, etapas cortadas ("Entregue") e rodapé sticky cobrindo conteúdo no 390.
- [ ] Download da arte (quando existir); endereço de entrega; `wa.me` com número já com 55.
- [ ] Tab: 100 tab stops na lista; foco ao abrir/voltar no mobile.

**Admin: Visão geral (A só por código)**
- [ ] Foco do sino e `ScrollRestoration` x hash; menu abrindo por cima do título e atraso de 400 ms; Tab no menu; zoom 200%.
- [ ] Badge a 3,9:1 e demais contrastes medidos (rótulos de grupo 11px, `--cor-texto-mudo`).
- [ ] Skeleton/CLS ao trocar período; estado vazio de alertas; KPIs 2x2 no mobile; foco por teclado na rosca.

**Pedido público (API estava mockada)**
- [ ] Com pedido real: os 5 status (incl. `AGUARDANDO_APROVACAO`), carregando, erro de rede, 404 real, pagamento pendente.
- [ ] Capturas de PRONTO e ENTREGUE (o C avisa que podem ter terminado em background).
- [ ] Quebras "Rosa ·"/"500ml" e "e-"/"mail" em 390 e 320.

**Carrinho/checkout**
- [ ] CTA duplicado no 390 abaixo da dobra (D12): rolar até o Resumo.
- [ ] Pix de teste no gateway sandbox e cartão: tela pós-pedido, erro de envio persistente, foco após remover/concluir.
- [ ] Coreografia no 3G/CPU lenta; `prefers-reduced-motion`; safe-area lateral.

**Produto + editor**
- [ ] Fácil passos 2 e 3, 360°, Frente/Verso, tour, fundo, upload válido/inválido/baixa resolução, envio ao R2, adicionar ao carrinho.
- [ ] Pinça e rotação com dois dedos em dispositivo real; `touch-action` conflitando com o giro.
- [ ] Campo de quantidade com texto (virou 202); `ProdutoProntoPage` depois de decidir D-08.

**Login**
- [ ] Sucesso real com credencial; deep link `state.de`; forced-colors; zoom do iOS com 15px; leitor de tela.
- [ ] Rótulo "PAINEL / LOGIN" removido: confirmar que o CSS órfão não vaza.

**Catálogo e estados**
- [ ] Chips vazios depois da correção; hover/foco real; foco preso e Esc do dialog (Ap não verificou; o A sim).
- [ ] 404 com cabeçalho; `/admin/xyz`; "Em construção" no 390 depois do `align-content`; menu mobile com pista de rolagem.

**Transversal**
- [ ] Lighthouse em build de produção (nenhum foi rodado); contraste medido nos tokens `--cor-status-*` sobre `-fundo`; teclado completo e NVDA/VoiceOver; 320px; texto a 200%; Windows high contrast; nenhum overflow horizontal após as mudanças.
- [ ] Reauditar a Onda 1 inteira antes de seguir para a Onda 2.
