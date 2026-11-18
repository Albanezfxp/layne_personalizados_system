# CLAUDE.md — E-commerce de Personalizados (Layne)

Guia para o Claude Code neste projeto. Fonte: "Proposta e Escopo: E-commerce de Personalizados (Layne)" (18/10/2026, @Gabriel). Responda e escreva em pt-BR.

## Visão geral

E-commerce da loja de personalizados da Layne (copos, xícaras, canecas, etc (aguardando a confirmacao de todos os produtos que tem na loja)). Objetivo: **os pedidos de personalizados passam a ser feitos somente pelo site**, sem WhatsApp e sem atendimento presencial, tirando esse gargalo da equipe. O catálogo completo (vindo de planilha) entra no site, mas o foco é a venda de personalizados.

O pedido nasce e termina no site; o WhatsApp fica só como botão de suporte/dúvidas.

## Escopo da v1

Entrega o ciclo completo do pedido, da escolha do produto até a produção.

### Loja (cliente)

- Catálogo com estilo de e-comerce
- Página de produto com variações (cor, tamanho) e campos de personalização: texto, upload de arte/logo/foto, opcao se o cliente quer fazer a Aprovação de arte pelo cliente e observações.
- Carrinho e checkout com cadastro leve (nome, WhatsApp, e-mail).
- Pagamento online com Pix e cartão.
- Acompanhamento do pedido por link ou e-mail.

### Painel administrativo (Layne)

- Gestão de produtos, preços e estoque.
- Importação de produtos por planilha (CSV/XLSX).
- Lista de pedidos com download das artes enviadas.
- Fila de produção com status: `recebido` → `em produção` → `pronto` → `entregue`.
- Notificações automáticas ao cliente a cada mudança de status.
- cálculo de frete

### Fora da v1 (a combinar)

cupons, avaliações, , relatórios de vendas, "repetir pedido".

## Fluxos

**Cliente:** escolhe produto → personaliza (editor 2D, texto, arte, quantidade, observações) → carrinho, dados e forma de entrega (retirada ou envio, a definir) → paga (Pix/cartão) → confirmação com nº do pedido → acompanha status por link/e-mail → é avisado quando fica pronto.

**Layne:** recebe pedido pago no painel → baixa arte e observações → produz → atualiza status (em produção, pronto, entregue) → cliente é avisado automaticamente.

## Editor visual 2D (DENTRO da v1)

Decisão atualizada: o editor 2D **faz parte da v1**. O valor dessa parte ainda precisa ser definido com a cliente.

- Cliente vê o produto com a área de impressão marcada; digita texto, escolhe fonte/cor, sobe imagem, arrasta, redimensiona e gira; preview aplicado na foto do produto.
- Sistema gera imagem em alta resolução que a Layne baixa e manda para produção.
- Biblioteca open source (Fabric.js ou Konva.js).
- Cada tipo de produto precisa de um **template** (foto + área exata de impressão), cadastrado uma vez.
- Preview aproximado (em caneca a arte "dá a volta", no preview aparece plana).
- Validar tamanho mínimo da imagem no upload (evitar impressão borrada).

**Requisito de arquitetura:** o pedido/personalização deve guardar a arte final gerada pelo editor (imagem em alta resolução) + os dados do design (ex.: JSON do canvas), para o painel e a fila de produção usarem direto. Manter também o fluxo simples (texto, upload de arte e observações) como alternativa.

## Integrações

| Integração               | Opção sugerida                | Na v1?                  | Observação                                                                           |
| ------------------------ | ----------------------------- | ----------------------- | ------------------------------------------------------------------------------------ |
| Pagamento (Pix e cartão) | Mercado Pago ou Asaas         | Sim (única obrigatória) | Gateway a escolher com a cliente; conta no CPF/CNPJ da Layne; taxas cobradas à Layne |
| E-mail transacional      | Resend, Brevo ou SMTP simples | Sim                     | Confirmação e mudança de status                                                      |
| Frete                    | Melhor Envio ou Correios      | layne faz o frete       | Só se a Layne enviar pedidos; senão retirada/entrega local                           |
| WhatsApp                 | Botão de suporte              | Sim                     | Notificação automática pela API oficial tem custo por mensagem — não usar na v1      |
| Armazenamento das artes  | Na própria VPS                | Sim                     | Prever limpeza periódica ou storage externo (ex.: Cloudflare R2)                     |

## Infraestrutura e hospedagem

- VPS Hostinger **KVM 1**, 1 ano incluso no valor do projeto (R$ 395,88/ano; domínio grátis no 1º ano).
- Como é VPS, **sem painel pronto**: configuração de servidor, domínio, SSL, segurança e rotina de backup fazem parte da entrega.
- Pós 1º ano: renovação KVM 1 ≈ R$ 67,99/mês (~R$ 816/ano); domínio ≈ R$ 201,99/ano; backups diários opcionais R$ 16,99/mês (~R$ 204/ano).

## Valores e condições (contexto comercial)

- Projeto: **R$ 1.500**, com 1 ano de hospedagem.
- Incluso: site + painel conforme v1, importação da planilha, integração com gateway, servidor/domínio/SSL, 1 ano de hospedagem.
- Editor 2D: agora na v1, valor a definir.
- Não incluso: hospedagem/domínio a partir do 2º ano, backups diários, taxas do gateway, manutenção/suporte pós-entrega.
- **Não expandir o escopo além da v1 sem alinhar com Gabriel** — itens "fora da v1" são cobrados/negociados à parte.

## Pontos em aberto (não assumir; perguntar ao Gabriel)

- [ Entrega tb,] Entrega dos pedidos ou só retirada na loja (define se frete entra)?
- [opcao que o cliente decide se quer ou nao aprovar ] Aprovação de arte pelo cliente antes da produção, ou produção direta?
- [ quantidade infinita] Quantidade de produtos na planilha e se todos são personalizáveis.
- [ Logo sera enviada, quando enviada mudar aqui] Logo, identidade visual e domínio da Layne já definidos?
- [ Layne ou suas duas funcionarias todas com o mesmo login] Quem cadastra produtos e atualiza preços no dia a dia?
- [ Mercado pago] Gateway de pagamento: a Layne já tem conta em algum?
- [10dez ] Prazo de entrega do projeto (cronograma só após isso).
- [ React +vite + nestjs + prisma + sql] **Tecnologia do site** (Next.js, Laravel ou WooCommerce) — impacta prazo e o encaixe do editor 2D. Stack ainda não definida; não presumir uma.
- [ Entra na V1] Valor do editor 2D (já decidido que entra na v1).
- [30 dias gratis ] Manutenção/suporte pós-entrega e contratação de backups diários.

## Regra do banco de dados (OBRIGATÓRIA)

**Só mexa no banco de dados quando o Gabriel pedir e deixar explícito o que fazer.** Isso vale para:

- criar/alterar/apagar tabelas, colunas, índices ou schema;
- criar e rodar migrations;
- inserir, atualizar ou apagar dados (inclusive seeds e importações);
- rodar qualquer comando que escreva no banco (local ou produção).

Se uma tarefa parecer exigir mudança no banco e o pedido não for explícito, **pare e pergunte** (em pt-BR) em vez de fazer. Não presuma, não "aproveite" para ajustar schema e não rode migrations por conta própria. Leitura (consultas SELECT) só quando necessária para a tarefa pedida.

## Diretrizes de desenvolvimento

- Priorizar o fluxo de personalizados: o checkout deve coletar tudo que a Layne precisa para produzir, sem precisar chamar o cliente no WhatsApp.
- Entidades principais prováveis: Produto (+ variações), Categoria, Carrinho, Pedido, Item do pedido (com dados de personalização e arquivos de arte), Cliente (cadastro leve), Pagamento, Status de produção.
- Importador de planilha CSV/XLSX deve ser idempotente e validar linhas, reportando erros por linha.
- Uploads de arte: validar tipo/tamanho, guardar fora do diretório público não autenticado, permitir download no painel e prever política de limpeza.
- Pagamento: confirmar via webhook do gateway (não confiar só no retorno do front); pedido só entra na fila de produção quando pago.
- Mudança de status dispara e-mail ao cliente automaticamente.
- Painel administrativo exige autenticação; link de acompanhamento do cliente deve usar token não adivinhável.
- Interface em pt-BR, mobile-first (cliente acessa pelo celular), valores em R$.
- Segurança básica na VPS: HTTPS, firewall, atualizações, backups.
