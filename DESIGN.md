---
name: Layne Personalizados
description: "Imprimindo ideias: e-commerce de personalizados (copos, xícaras, canecas) com identidade rosa-tinta e acentos CMYK."
colors:
  # Primitivos (medidos por pixel na logo)
  rosa-tinta: "#F4274F"
  rosa-tinta-forte: "#D81B43"
  rosa-tinta-profunda: "#B3123A"
  rosa-tinta-suave: "#FDE9ED"
  grafite: "#3D3D3D"
  grafite-suave: "#4B4B4B"
  cinza-texto-secundario: "#5F5F5F"
  cinza-borda: "#E4E4E4"
  cinza-card: "#F4F4F4"
  papel: "#FFFFFF"
  papel-quente: "#FEFEFE"
  verde-tinta: "#06AC3F"
  verde-tinta-texto: "#047A2D"
  azul-tinta: "#0092D9"
  azul-tinta-texto: "#00689A"
  roxo-tinta: "#703A9C"
  amarelo-tinta: "#FCD00F"
  amarelo-tinta-texto: "#6B5400"
  erro: "#C4122F"
  sucesso: "#047A2D"
typography:
  display:
    fontFamily: "Montserrat, 'Segoe UI', system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Montserrat, 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title:
    fontFamily: "Montserrat, 'Segoe UI', system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "'Nunito Sans', 'Segoe UI', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Montserrat, 'Segoe UI', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "normal"
rounded:
  sm: "6px"
  md: "12px"
  lg: "20px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.rosa-tinta-forte}"
    textColor: "{colors.papel}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "14px 28px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.rosa-tinta-profunda}"
  button-secondary:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.pill}"
    padding: "14px 28px"
    height: "48px"
  card-produto:
    backgroundColor: "{colors.cinza-card}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.md}"
    padding: "12px"
  input:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.grafite}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
    height: "48px"
  tag-categoria:
    backgroundColor: "{colors.rosa-tinta-suave}"
    textColor: "{colors.rosa-tinta-profunda}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

<!-- Atualizado à mão em 26/11/2026 a partir do código. A fonte da verdade dos tokens é frontend/src/styles/tokens.css. -->

# Design System: Layne Personalizados

## Overview

**Creative North Star: "A Gota de Tinta"**

A identidade nasce da logo: uma gota rosa-tinta que acabou de cair no papel, cercada por pingos de tinta nas cores de impressão (verde, azul, roxo, amarelo). O site é um papel branco limpo onde o produto e a arte do cliente são protagonistas, e a rosa-tinta aparece como a marca de quem personaliza: o botão **Personalizar**, o preço em destaque, o foco. As cores de acento são pingos pontuais, nunca fundo de seção.

**Direção atual: "gráfica premium", contida.** O mundo da gráfica aparece no material (retícula de meio-tom no lugar do cinza chapado), na resposta à interação (marcas de corte rosa na peça sob o ponteiro ou foco) e no acabamento tipográfico (R$ menor, numerais finos com filetes). Sem ornamentos de margem (alvos de registro, barra de cor, slug). Os desenhos SVG dos produtos personalizáveis são a linguagem oficial.

Tom visual: leve, limpo, amigável e confiável. Tipografia sans geométrica arredondada (a mesma família visual da logo), muito branco, cards cinza claro que deixam a foto do produto em evidência (referências de catálogo 01 e 03 em `inspiracoes/referencias-catalogo/README.md`), cantos generosos, sombras suaves. Mobile-first: o cliente compra e personaliza pelo celular.

**Key Characteristics:**
- Papel branco + grafite + uma única voz de cor (rosa-tinta); acentos CMYK só em pingos pequenos.
- O botão "Personalizar" é o elemento de maior peso visual de qualquer card ou página de produto.
- Interface em pt-BR, valores em R$, alvos de toque de pelo menos 44px.
- Fotos de produto em fundo cinza uniforme (padroniza fotos de origens diferentes).

## Colors

Paleta extraída por pixel da logo: um rosa-vermelho vibrante, dois grafites e quatro acentos de tinta. Os valores da logo são preservados como primitivos; variantes "forte/profunda/texto" existem **apenas** para garantir contraste AA (ver tabela).

### Primary
- **Rosa-tinta** (#F4274F): cor da marca (texto "Layne" e gota). Usar em ícones, bordas de foco, gráficos, ilustrações e texto **grande** (>= 24px, ou >= 18,66px em negrito). Não usar como fundo de botão com texto de 16px.
- **Rosa-tinta forte** (#D81B43): versão para UI com texto. Fundo do botão primário com texto branco, preço em destaque, links.
- **Rosa-tinta profunda** (#B3123A): hover/pressionado do primário e texto sobre rosa suave.
- **Rosa-tinta suave** (#FDE9ED): fundo de seleção em controles da loja e tags. Linha selecionada em listas do painel é neutra (cinza card com barra ou contorno grafite).

### Secondary (acentos de tinta, uso pontual)
- **Verde-tinta** (#06AC3F): swatch de cor, indicador "pago" (ícone, não texto) e status "Entregue". Texto: #047A2D.
- **Azul-tinta** (#0092D9): swatch, tag de categoria, link informativo secundário. Texto: #00689A.
- **Roxo-tinta** (#703A9C): swatch, tag "Personalizável" e status "Em produção". Passa AA como texto sobre branco.
- **Amarelo-tinta** (#FCD00F): swatch e selo "Novo/Destaque" como fundo com texto grafite. Nunca como texto ou ícone fino sobre branco.

### Neutral
- **Papel** (#FFFFFF; a logo usa #FEFEFE): fundo da página e do cabeçalho.
- **Cinza card** (#F4F4F4): fundo dos cards de produto e do preview do editor.
- **Cinza borda** (#E4E4E4): divisórias, bordas de input e do grid de linhas finas.
- **Grafite** (#3D3D3D): texto principal e títulos (cor de "Personalizados" na logo).
- **Grafite suave** (#4B4B4B): slogan, texto de apoio.
- **Cinza texto secundário** (#5F5F5F): legendas, placeholders (>= 4,5:1 sobre branco).

### Semânticos
- **Erro** (#C4122F) e **Sucesso** (#047A2D). Erro nunca depende só de cor: sempre ícone + mensagem em texto. Prazo atrasado usa a cor de erro + ícone.
- **Atenção** (`--cor-atencao-*`, amarelo suave com texto escuro): pagamento pendente.

### Status do pedido
São quatro, definidos num único módulo (`features/orders/statusPedido.ts`). Não existe etapa de aprovação de arte.

| Status | Cor (`--cor-status-*`) |
|---|---|
| Recebido | azul |
| Em produção | roxo |
| Pronto | laranja (#E8710A; fundo #FDEEE1, texto #9A4600) |
| Entregue | verde-tinta (#06AC3F; fundo #E1F5E8, texto #047A2D) |

Cada status tem três tokens em `tokens.css` (base, `-fundo`, `-texto`). Para trocar uma cor, altere só ali: pílulas, fila, ficha e rosca leem esses tokens.

Nenhum status usa o rosa. Todo status aparece com rótulo em texto (laranja e verde ficam próximos para deuteranopes). O laranja é exclusivo do status "Pronto".

### Contraste verificado (WCAG, razão calculada)
| Par | Razão | Uso permitido |
|---|---|---|
| Grafite #3D3D3D sobre branco | ~10,9:1 | Qualquer texto (AAA) |
| Grafite suave #4B4B4B sobre branco | ~8,7:1 | Qualquer texto |
| Branco sobre rosa-tinta forte #D81B43 | ~5,0:1 | Texto de botão, qualquer tamanho (AA) |
| Branco sobre rosa-tinta #F4274F | ~4,0:1 | **Só texto grande/negrito grande e componentes de UI (3:1)**; reprova AA para texto normal |
| Rosa-tinta #F4274F sobre branco | ~4,0:1 | Só texto grande, ícones, bordas, foco |
| Rosa-tinta forte #D81B43 sobre branco | ~5,0:1 | Preço, links, texto normal |
| Roxo #703A9C sobre branco | ~7,6:1 | Texto e fundo com texto branco |
| Azul #0092D9 / verde #06AC3F sobre branco | ~3,4:1 / ~3,0:1 | **Só não-texto** (swatch, ícone, borda); para texto usar as versões "texto" |
| Amarelo #FCD00F sobre branco | ~1,4:1 | **Nunca** texto; só como fundo com texto grafite (~7,6:1) |

Atenção: o rosa exato da logo (#F4274F) **não** atinge 4,5:1 com texto branco pequeno. Por isso o botão "Personalizar" usa #D81B43. Se a cliente exigir o rosa exato da logo no botão, o texto deve ser >= 18,66px em negrito. Rever os números com ferramenta de contraste antes de publicar.

### Named Rules
**A Regra da Uma Voz.** A rosa-tinta ocupa no máximo ~10% de uma tela e significa só três coisas: marca, ação e foco. Não indica status, atraso, erro nem seleção de linha. Se tudo é rosa, nada é.

**A Regra do Pingo.** Verde, azul, roxo e amarelo são pingos de tinta: swatches de cor, tags de categoria, pequenos indicadores. Nunca fundo de seção, nunca dois acentos disputando o mesmo card, nunca amarelo como texto.

**A Regra do Papel.** Fundo branco ou cinza card. Sem gradientes de marca em fundos; a cor vive nas fotos dos produtos e na arte do cliente.

### Tokens como variáveis CSS (primitivos para semânticos)
```css
:root {
  /* primitivos */
  --rosa-tinta: #F4274F;
  --rosa-tinta-forte: #D81B43;
  --rosa-tinta-profunda: #B3123A;
  --rosa-tinta-suave: #FDE9ED;
  --grafite: #3D3D3D;
  --grafite-suave: #4B4B4B;
  --cinza-texto: #5F5F5F;
  --cinza-borda: #E4E4E4;
  --cinza-card: #F4F4F4;
  --papel: #FFFFFF;
  --verde-tinta: #06AC3F;   --verde-tinta-texto: #047A2D;
  --azul-tinta: #0092D9;    --azul-tinta-texto: #00689A;
  --roxo-tinta: #703A9C;
  --amarelo-tinta: #FCD00F; --amarelo-tinta-texto: #6B5400;
  --vermelho-erro: #C4122F;

  /* semânticos (o código da UI usa SÓ estes) */
  --cor-fundo: var(--papel);
  --cor-superficie: var(--cinza-card);
  --cor-borda: var(--cinza-borda);
  --cor-texto: var(--grafite);
  --cor-texto-apoio: var(--cinza-texto);
  --cor-marca: var(--rosa-tinta);              /* ícones, bordas, texto grande */
  --cor-acao: var(--rosa-tinta-forte);         /* fundo de CTA, preço, link */
  --cor-acao-hover: var(--rosa-tinta-profunda);
  --cor-acao-suave: var(--rosa-tinta-suave);
  --cor-sobre-acao: var(--papel);
  --cor-foco: var(--rosa-tinta);
  --cor-erro: var(--vermelho-erro);
  --cor-sucesso: var(--verde-tinta-texto);

  /* raios */
  --raio-sm: 6px; --raio-md: 12px; --raio-lg: 20px; --raio-pill: 999px;

  /* espaçamento (base 4px) */
  --esp-1: 4px; --esp-2: 8px; --esp-3: 12px; --esp-4: 16px;
  --esp-6: 24px; --esp-8: 32px; --esp-12: 48px; --esp-16: 64px;

  /* sombras */
  --sombra-card: 0 1px 2px rgba(61, 61, 61, 0.06);
  --sombra-card-hover: 0 8px 24px rgba(61, 61, 61, 0.12);
  --sombra-acao: 0 4px 14px rgba(216, 27, 67, 0.28);
  --sombra-modal: 0 16px 48px rgba(61, 61, 61, 0.20);

  /* movimento */
  --ease-padrao: cubic-bezier(0.2, 0, 0, 1);
  --dur-rapida: 120ms; --dur-media: 200ms;
}
```
Regra de camadas: componentes consomem tokens **semânticos**; primitivos só aparecem nesta definição.

## Typography

**Display/Títulos:** Montserrat (fallback `'Segoe UI', system-ui, sans-serif`), pesos 600 e 700.
**Corpo:** Nunito Sans (mesmo fallback), pesos 400 e 600.
**Label/botões:** Montserrat 600, caixa de frase ("Adicionar ao carrinho"), sem tracking aberto.

**Caráter:** a logo usa uma sans geométrica arredondada ("Layne" em peso médio, "Personalizados" com tracking aberto). Montserrat conversa diretamente com ela e dá firmeza aos títulos e preços; Nunito Sans, de terminais suaves, mantém o corpo amigável e legível no celular. Alternativa se a Montserrat parecer larga demais: Quicksand nos títulos (mais arredondada, usar só >= 20px; é fina em tamanhos pequenos). Carregar via `font-display: swap` e no máximo 2 famílias.

### Hierarchy
- **Display** (700, 2,25rem / 36px mobile, até 3rem no desktop, line-height 1,1): título de hero/campanha. Um por página.
- **Headline** (700, 1,5rem / 24px, 1,2): título de seção e de produto.
- **Title** (600, 1,125rem / 18px, 1,3): nome do produto no card, títulos de bloco do checkout.
- **Body** (400, 1rem / 16px, 1,55): descrições e formulários; largura máxima 65-75ch. Nunca abaixo de 16px em inputs (evita zoom no iOS).
- **Label** (600, 0,875rem / 14px nos botões; 13px em tags e rótulos): caixa de frase.
- **Piso:** nenhum texto abaixo de 12px; dado principal (ex.: nome do cliente na lista) em 14px ou mais.
- **Caixa alta:** não usar em botões, rótulos, abas ou cabeçalhos de tabela. Hierarquia vem de peso, tamanho e cor.
- **Preço** (Montserrat 700, 1,25rem, cor `--cor-acao`): sempre "R$ 49,90", com R$ e vírgula.

### Named Rules
**A Regra do Slogan.** "Imprimindo ideias" é tratado como a logo trata: pequeno, tracking aberto, grafite suave, nunca competindo com o título.

## Layout

Mobile-first, base 360px. Espaçamento em escala de 4px (4, 8, 12, 16, 24, 32, 48, 64).

- **Breakpoints:** 480 (celular grande), 768 (tablet), 1024 (desktop), 1280 (largo). Container máximo 1200px, gutter 16px mobile / 24px desktop.
- **Catálogo:** 2 colunas no celular, 3 em 768+, 4 em 1280 (referências 01/04). Filtros em acordeão/bottom sheet no mobile e sidebar no desktop (02/03); busca em destaque no topo (01); chips de categoria roláveis na horizontal (02).
- **Página de produto:** foto/editor em cima, escolhas (cor, tamanho) e campos de personalização embaixo; sem barra fixa: quantidade e "Adicionar · total" fecham o painel de opções (no modo Fácil, só no último passo, no lugar do "Continuar", com "Voltar" ao lado). Nos produtos prontos, quantidade e "Adicionar" ficam na coluna de compra. O lado da prévia é trocado pelas abas Frente/Verso/360° abaixo dela.
- **Editor 2D:** tela cheia no mobile, área de impressão marcada, barra de ferramentas inferior com alvos de 44px; no desktop, preview à esquerda e painel de propriedades à direita.
- **Checkout:** uma coluna, 3 passos curtos (dados, entrega, pagamento); só pedir nome, WhatsApp e e-mail.
- **Barra de benefícios** (02, adaptada): prazo de produção, Pix/cartão, envio ou retirada, suporte por WhatsApp.
- **Densidade:** respirada. Entre seções 48px mobile / 64px desktop; dentro de cards 12-16px.
- **Acessibilidade de toque:** alvo mínimo 44x44px, espaço >= 8px entre alvos.

## Elevation & Depth

Híbrido, mas quieto: **camadas tonais primeiro** (branco sobre cinza card), sombra só como resposta a estado. Cards em repouso quase planos; elevam no hover/foco.

### Shadow Vocabulary
- **Card repouso** (`box-shadow: 0 1px 2px rgba(61,61,61,.06)`): cards de produto.
- **Card hover** (`0 8px 24px rgba(61,61,61,.12)`): elevação no hover (desktop) e no toque.
- **Ação** (`0 4px 14px rgba(216,27,67,.28)`): só sob o botão primário, evoca a gota; remover em disabled.
- **Modal/sheet** (`0 16px 48px rgba(61,61,61,.20)`): dialogs, bottom sheets, carrinho lateral.

### Named Rules
**A Regra Plana por Padrão.** Superfícies em repouso são planas; sombra aparece como resposta (hover, foco, abertura).

## Shapes

Linguagem arredondada, herdada da gota e da tipografia: raio 6px em inputs, 12px em cards e imagens, 20px em bottom sheets e modais, **pílula (999px) em botões, chips e tags**. Pingos de tinta circulares (swatches de cor com 24-32px, borda 1px cinza para o branco aparecer). Bordas de 1px #E4E4E4; no catálogo minimalista, grid de linhas finas (referência 04). Evitar ângulos retos agressivos e cantos recortados.

## Components

### Buttons
- **Shape:** pílula (999px), altura 48px, padding 14px 28px, label em Montserrat 600 14px, caixa de frase.
- **Primário "Personalizar"** (`--cor-acao` #D81B43, texto branco): ação principal de card e produto. Um primário por região visível. Com ícone de gota/pincel opcional à esquerda.
- **Hover:** fundo #B3123A + sombra de ação; `translateY(-1px)` em 120ms. **Active:** #B3123A, sem sombra, `scale(.98)`. **Focus-visible:** anel 3px rosa-tinta #F4274F com offset 2px (visível sobre branco e sobre o próprio botão). **Disabled:** fundo #E4E4E4, texto #5F5F5F, sem sombra, `cursor: not-allowed`. **Loading:** spinner branco, largura mantida, texto "Salvando…" para leitores de tela.
- **Secundário "Adicionar ao carrinho"** (fundo branco, borda 1.5px grafite, texto grafite): hover com fundo #F4F4F4. No card pode virar botão circular de sacola (referência 03), em grafite escuro, com `aria-label`.
- **Terciário/link:** texto #D81B43 sublinhado no hover.
- **Suporte WhatsApp:** link discreto no rodapé e nos becos sem saída (ex.: pedido não encontrado), nunca no lugar do CTA principal e sem nenhum fluxo de pedido por lá. Número provisório: (83) 92160-1981, em `lib/whatsapp.ts`.

### Chips e tags
- **Filtro/categoria:** pílula, fundo branco, borda #E4E4E4, texto grafite; selecionado: fundo rosa suave, borda e texto rosa profundo.
- **Tag de categoria/destaque:** fundo tonal do acento (azul/verde/roxo a ~12%) com texto na versão "texto" do acento (ex.: azul #00689A). Selo "Novo"/"Mais vendido": fundo amarelo #FCD00F com texto grafite. "Personalizável": roxo #703A9C com texto branco.

### Cards de produto
- **Fundo** cinza card #F4F4F4, raio 12px, padding 12px, foto em fundo uniforme; nome (Title), preço (rosa forte), swatches de cor (referência 02) e dois botões (Personalizar + carrinho) conforme referência 01. Em mobile, só "Personalizar" em largura total e o carrinho em ícone.
- **Hover:** sombra de card hover, foto com leve zoom (1.03).

### Inputs / Fields
- Fundo branco, borda 1px #BDBDBD (>= 3:1 contra o branco), raio 6px, altura 48px, fonte 16px. Label sempre visível acima (não só placeholder).
- **Focus:** borda 2px rosa-tinta + anel `0 0 0 3px #FDE9ED`. **Erro:** borda #C4122F + ícone + mensagem abaixo em #C4122F. **Disabled:** fundo #F4F4F4.
- Upload de arte: área tracejada com raio 12px, mensagem de tamanho mínimo e formatos aceitos; erro de resolução baixa explicado em linguagem simples.

### Navigation
- Cabeçalho branco, logo à esquerda, busca em destaque, carrinho com contador (bolinha rosa forte, texto branco). Mobile: menu hambúrguer + busca expansível; categorias em chips roláveis. Link ativo: sublinhado de 2px rosa-tinta, não só mudança de cor.

### Editor 2D (componente de assinatura)
Prévia do produto com a área de impressão em tracejado rosa-tinta. No modo Livre a arte é manipulada **direto no produto**: arrastar move, o botão grafite no canto redimensiona e gira (alvo de 44px) e dois dedos fazem pinça; fora da arte, arrastar gira o produto. No teclado: setas movem, + e - mudam o tamanho, [ e ] giram. Abaixo de 1200px a prévia fica presa no topo (no celular, com até 30% da altura da tela). Texto "prévia aproximada: a arte acompanha a curva" visível perto do preview.

### Arte do cliente
A arte aparece em todo lugar onde o pedido aparece: sacola, resumo, acompanhamento público, ficha do pedido e fila de produção.

### Carregamento
`CarregandoGota`: a gota da marca enche de tinta e esvazia em onda, com o texto do que está carregando (`role="status"`). Com movimento reduzido, fica parada pela metade. Não usar "Carregando…" solto.

### Entrega
Só Cabedelo e João Pessoa/PB. Cidade e bairro são listas fechadas (seletor nativo); o frete aparece assim que o bairro é escolhido e já entra no total.

## Do's and Don'ts

### Do:
- **Do** usar #D81B43 como fundo de qualquer botão com texto pequeno e branco; #F4274F só para ícones, bordas, foco e texto grande.
- **Do** manter o "Personalizar" como o elemento de maior peso visual no card e na página de produto.
- **Do** consumir apenas tokens semânticos (`--cor-acao`, `--cor-texto`...) no código da UI.
- **Do** mostrar variações como swatches circulares (pingos) com borda fina e nome acessível (`aria-label="Cor azul"`).
- **Do** manter alvos de toque >= 44px e anel de foco visível em tudo que é interativo.
- **Do** mover o foco junto quando o conteúdo focado some (remover item, abrir ou fechar ficha no celular, erro de login).
- **Do** falar com a cliente final em pt-BR direto e simpático (ver Tom de voz).

### Don't:
- **Don't** usar amarelo (#FCD00F) como cor de texto ou ícone fino sobre branco.
- **Don't** usar verde #06AC3F ou azul #0092D9 como cor de texto de corpo (razão ~3:1); use as versões "texto".
- **Don't** usar mais de um acento por card nem acentos como fundo de seções inteiras (Regra do Pingo).
- **Don't** colocar texto branco pequeno sobre #F4274F.
- **Don't** transmitir status só por cor (ex.: pedido "pronto" precisa de texto e ícone, não só bolinha verde).
- **Don't** usar gradientes arco-íris decorativos, glassmorphism ou sombras pesadas; o visual é papel limpo.
- **Don't** esticar, recolorir, sombrear ou girar a logo.
- **Don't** apresentar avaliações com estrelas (fora da v1); mostrar só o preço.

## Tom de voz (pt-BR)

Calorosa, direta e criativa, como uma amiga que entende de personalização. Frases curtas, verbos de ação, sem jargão técnico, sem exagero de exclamações (no máximo uma por tela).

- **CTAs:** "Personalizar", "Adicionar ao carrinho", "Finalizar pedido", "Pagar com Pix", "Acompanhar pedido". Evitar "Submeter", "Prosseguir".
- **Sugestões de microcopy:** "Crie a sua arte", "Sua arte, do seu jeito", "Imprimindo ideias".
- **Erros úteis:** "Essa imagem é pequena e pode ficar borrada. Envie uma com pelo menos X px." Nunca culpar o cliente.
- **Status do pedido:** "Recebemos seu pedido", "Estamos produzindo", "Pronto! Pode retirar / já saiu para entrega", "Entregue".
- **Moeda e formato:** "R$ 49,90", datas "18/10/2026", tratamento por "você".
- **WhatsApp:** só "Dúvidas? Fale com a gente", nunca para fechar pedido.

## Uso da logo

Arquivo atual: `frontend/src/assets/images/logo-layne.webp` (662 x 362, fundo branco; gota e pingos CMYK + "Layne" em rosa-tinta + "Personalizados" grafite + slogan "Imprimindo ideias").

- **Versão principal (completa):** logo com slogan, sobre branco ou cinza card. Usar na home, rodapé, e-mails transacionais e página de login do painel.
- **Versão compacta (cabeçalho mobile):** sem slogan, ou só gota + "Layne". Altura mínima de 28px; a versão completa só a partir de 120px de largura para o slogan continuar legível (se o slogan ficar ilegível, use a compacta).
- **Favicon/ícone de app:** só a gota rosa-tinta (#F4274F) com o brilho branco, sem os pingos; fundo branco ou rosa suave.
- **Versão monocromática:** grafite #3D3D3D ou branco, para fundos fotográficos ou impressão em 1 cor.
- **Área de respiro:** margem mínima ao redor igual à altura do "L" de "Layne" (aprox. 1x a altura da gota inteira / 2); nenhum elemento, texto ou borda dentro dessa área.
- **Fundos:** branco, cinza card ou rosa suave. Sobre foto ou fundo escuro, usar a versão branca. Nunca sobre o rosa da marca na versão colorida.
- **Proibido:** esticar ou comprimir, trocar a cor da gota/pingos, reordenar os pingos, adicionar sombra, contorno ou rotação.
- **Pendências:** a cliente enviará a logo final; pedir SVG vetorial e versões (compacta, ícone, monocromática, fundo transparente). O arquivo atual é raster com fundo branco e não serve para favicon nem fundos coloridos; para e-mails transacionais, gerar um PNG (clientes de e-mail têm suporte irregular a WebP). Quando a logo final chegar, remedir as cores e atualizar os primitivos acima.

## Movimento

Curto e funcional: 120-200ms, `cubic-bezier(0.2, 0, 0, 1)`, só `transform` e `opacity`. Hover em cards e botões, abertura de bottom sheet/filtros, confirmação "Adicionado ao carrinho" (a gota pode "pingar" uma vez, 300ms). Respeitar `prefers-reduced-motion: reduce` desligando translações e zoom.

## Referências de catálogo

Fonte: `inspiracoes/referencias-catalogo/README.md`. Mapa para este sistema: **01 Stuffus** (busca em destaque, categorias laterais, cards cinza, dois botões Personalizar/Adicionar, paginação, recomendações); **02 FORMA** (filtros laterais por categoria/tamanho/cor/preço em R$, swatches no card, chips de categoria, barra de benefícios); **03 Luminárias** (filtros em acordeão, tag de destaque, botão de sacola circular, fundo cinza uniforme); **04 Woods** (grid de linhas finas, tipografia como protagonista, só preço). A rosa-tinta e os pingos CMYK são o que diferencia a Layne dessas bases neutras.
