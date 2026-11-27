# Impressão das personalizações

Como a arte criada no site chega pronta para a produção da Layne.
Atualizado em 26/11/2026, com as respostas da Layne.

## Confirmado pela Layne

| Item | Informação |
|---|---|
| Técnicas | Sublimação, DTF e laser |
| Impressoras | Epson e HP LaserJet |
| Formatos | PNG, PDF e JPG |
| Papel | A3 e A4 |
| Espelhado | Sim |
| Do cliente ela precisa | Arte em PNG ou JPG e a quantidade |

| Produto | Área da arte (cm) | Onde vai | Técnica | Variações e preço |
|---|---|---|---|---|
| Caneca de porcelana | 21 × 9,7 | Volta total | Sublimação | Branca R$ 35 · alça e interior de cor R$ 40 · alça de coração R$ 45 · glitter R$ 50 · mágica R$ 60 · casal R$ 80 |
| Caneca shop térmica | 7 × 8 | Frente e verso | Sublimação | Alumínio ou branco, R$ 75 |
| Copo térmico | 7 × 8 | Frente e verso | Sublimação | Alumínio ou branco, R$ 75 |
| Garrafa térmica com glitter | 12 × 4 | Frente | Laser ou sublimação | Rosa, dourado, prata ou alumínio, R$ 110 |
| Azulejo | Tamanho da peça | Peça inteira | Sublimação | 10×10 R$ 28 · 15×15 R$ 35 · 15×20 R$ 48 · 10×30 R$ 60 · 20×30 R$ 75 · 30×40 R$ 150 |

## Como o site faz

1. **Editor:** a área segue a medida real do produto. Aceita PNG e JPG e avisa quando a imagem é pequena (menos de 150 dpi).
2. **Ao adicionar à sacola:** gera a arte em 300 dpi no tamanho real, sem espelho, e envia junto as imagens originais do cliente.
   - Caneca: um arquivo de 21 × 9,7 cm. Arte só na frente fica na metade direita; só no verso, na metade esquerda.
   - Frente e verso (copo e caneca shop): uma peça por lado que tenha arte.
3. **No painel**, na ficha do pedido:
   - **Arquivo para impressora (PDF):** A4 (ou A3, se não couber), espelhado, repetido pela quantidade, com marcas de corte. Imprimir em **tamanho real (100%)**.
   - **Gravação a laser:** marcar a opção para sair em preto puro, sem espelho.
   - **Arte avulsa:** PNG, JPEG ou PDF, com opção de espelhar.
   - **Imagem do cliente:** o arquivo como foi enviado.

A especificação de cada produto fica no `DesignTemplate` (`printWidthMm`, `printHeightMm`, `areaMode`, `technique`, `mirror`, `bleedMm`) e, enquanto a loja usa o catálogo local, em `frontend/src/features/products/mock/produtos.ts`. Mudou uma medida: alterar nos dois (o seed está em `backend/prisma/seed-data/catalogo.ts`).

## Perguntas pendentes para a Layne

1. Em 7 × 8 cm e 12 × 4 cm, qual medida é a largura? (O site assume a primeira.)
2. Em quais produtos você usa DTF?
3. Na garrafa, quando é laser e quando é sublimação? O "laser" é gravação a laser ou impressão na HP LaserJet?
4. A caneca casal são duas canecas com duas artes diferentes?
5. A caneca mágica e a com glitter usam a mesma área de 21 × 9,7 cm?
6. Você deixa sobra (sangria) na caneca e no azulejo? Quantos milímetros? (Hoje: nenhuma.)
7. O azulejo 30 × 40 não cabe no A3. Como você imprime?
8. Pode mandar 3 arquivos que já imprimiu e uma foto de cada produto?

## Próximo passo

**Teste real:** a Layne imprime um PDF gerado pelo site, aplica no produto e compara com o que faz hoje.
