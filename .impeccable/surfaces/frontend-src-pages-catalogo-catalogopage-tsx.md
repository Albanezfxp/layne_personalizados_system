---
version: 1
slug: "frontend-src-pages-catalogo-catalogopage-tsx"
primary_target: "frontend/src/pages/catalogo/CatalogoPage.tsx"
related_targets: ["frontend/src/features/products/components/CartaoProduto.tsx","frontend/src/features/products/components/CarrosselVitrine.tsx"]
---

# Catálogo (/catalogo)

Modo: Persuade (vitrine da loja; a pessoa decide e age). Público: cliente final no celular, comprando presente personalizado (caneca, copo, xícara, squeeze). Ação principal: escolher o produto e tocar em Personalizar; busca no hero.

Base aprovada pelo Gabriel (24/11/2026): o layout atual do /catalogo fica; os SVGs de produto são a linguagem oficial dos personalizáveis (não são provisórios). Pedido: direção de arte com "ar de gráfica premium", a11y junto.

Decisão de 24/11/2026: o hero "folha de prova" (marcas, alvos de registro, barra de cor, slug, gota como ponto final, ficha técnica) foi recusado e retrocedido; o hero original fica como está (só ganhou o botão de pausa da vitrine, por acessibilidade). A grade como folha de montagem foi aprovada. A direção segue contida: o mundo da gráfica aparece no material e na resposta à interação, não em ornamentos de margem.

## Direction contract

THESIS: Gráfica fina, contida: o que é impresso parece impresso (retícula de meio-tom no lugar do cinza chapado, marcas de corte quando a peça é escolhida, números e preços com acabamento tipográfico), e a página fica calma, com a rosa só onde a pessoa age. Recusa a vitrine genérica de e-commerce (botão colorido repetido em todo card, kicker acima de título, superfícies chapadas) e recusa a fantasia de gráfica (alvos, barras de cor e slugs decorando a margem).

OWN-WORLD: papel branco; superfícies em retícula de pontos grafite a 45° com o tom médio do antigo cinza de card; marcas de corte em traço fino rosa que crescem do canto na peça marcada; ações em contorno grafite que ganham a tinta rosa na peça marcada; preço rosa com "R$" menor; filetes finos separando blocos; Montserrat nos títulos, Nunito Sans no corpo; preço sempre pelo componente Preco (R$ menor); cantos arredondados (corte especial).

STORY: a pessoa vê exemplos reais no hero, busca ou percorre a grade calma, escolhe uma peça (que se "marca para corte") e personaliza; sente capricho de gráfica, não loja improvisada.

FIRST VIEWPORT: o hero aprovado, sem mudança de composição: painel cinza arredondado; à esquerda "Do seu jeito.", texto de apoio, busca com Buscar (ação principal da dobra) e garantias (Pix ou cartão, Envio ou retirada); à direita a vitrine de fotos em movimento com botão de pausa. Celular: empilhado, vitrine em faixa horizontal.

FORM: refinamento de mundo estabelecido (mudança de sistema aprovada pelo usuário); seed: none (pinned) "A direção artística precisa trazer um ar de gráfica premium" / "O design atual já está feito na rota /catalogo" / "Retroceda apenas o hero. E continue com o resto".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Interação assinatura

Na grade, a peça sob o ponteiro ou com foco ganha marcas de corte rosa em volta da imagem ("marcada para corte"), a ação vira rosa e a arte sobe 4px; em repouso a grade fica limpa.

## Em aberto

- DESIGN.md recebe a direção depois que o Gabriel aprovar o resultado (refresh/merge).
- Remoção das propostas V1–V5: só com confirmação explícita (mexe em routes/index.tsx, que outra sessão também edita).
