# Impressão das personalizações

Etapa: definir como a arte criada no site chega pronta para a produção da Layne.
Atualizado em 24/11/2026.

## O que já sabemos (confirmado pela Layne)

| Item | Informação |
|---|---|
| Técnicas usadas | Sublimação e laser |
| Formatos de arquivo citados | PNG, JPEG e PDF |

## O que ainda não sabemos

- Qual produto usa sublimação e qual usa laser.
- Se PNG/JPEG/PDF é o que o cliente envia ou o que ela manda para a impressora.
- Largura × altura da área de impressão de cada produto (cm).
- Se a arte dá a volta no produto (caneca, copo) ou é plana.
- Se a sublimação sai espelhada.
- Modelo da impressora e tamanho de papel (A4, A3, bobina).
- Arquivos reais de exemplo (sublimação e laser) e foto de cada produto.

## Hipóteses (a confirmar com a Layne)

| Técnica | Arquivo de saída esperado |
|---|---|
| Sublimação | PNG com fundo transparente, 300 DPI, tamanho real da área, em cores, geralmente espelhado |
| Laser | PNG ou PDF em preto e branco (um tom só), de preferência vetorial para texto e logo |

## Impacto no projeto

Cada produto precisa saber a sua técnica (sublimação ou laser). Isso define:

1. Se o editor 2D mostra cor ou só preto e branco.
2. Se a exportação sai espelhada.
3. Qual formato o painel baixa.

Pode exigir campo novo no banco. **Não alterar o banco sem pedido explícito do Gabriel** (regra do projeto).

## Plano

1. **Descoberta:** fechar as perguntas pendentes com a Layne (ver `mensagem-layne.md`).
2. **Template e exportação:** template por produto em mm e exportação em escala real (300 DPI).
3. **Ficha de produção (PDF)** e botão de download da arte no painel.
4. **Teste real:** a Layne imprime uma arte gerada pelo site e compara com a que ela faz hoje.
5. **Folha com vários pedidos (gang sheet):** só se o volume justificar.
