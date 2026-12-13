/*
 * Seed idempotente do catálogo (cores, categorias, produtos, variantes e templates).
 * Rodar duas vezes não duplica nada: tudo é casado por slug, SKU ou (produto, cor, opção).
 *
 * ATENÇÃO (CLAUDE.md): escreve no banco. Só rodar com pedido explícito do Gabriel:
 *   npx prisma db seed
 */
import { Prisma, PrismaClient } from '@prisma/client';
import {
  CATEGORIAS,
  CORES,
  ESTOQUE_INICIAL,
  PRODUTOS,
  templateDe,
  variantesDe,
} from '../src/catalogo-fixo/catalogo.js';

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(
    async (tx) => {
      // 1. Cores (chave: slug; o slug nunca muda depois de criado)
      const corId = new Map<string, string>();
      for (const [order, c] of CORES.entries()) {
        const cor = await tx.color.upsert({
          where: { slug: c.slug },
          create: { ...c, order },
          update: {
            name: c.name,
            hex: c.hex,
            translucent: c.translucent,
            order,
          },
        });
        corId.set(c.slug, cor.id);
      }

      // 2. Categorias
      const categoriaId = new Map<string, string>();
      for (const [order, c] of CATEGORIAS.entries()) {
        const cat = await tx.category.upsert({
          where: { slug: c.slug },
          create: { ...c, order },
          update: { name: c.name, accent: c.accent, order },
        });
        categoriaId.set(c.slug, cat.id);
      }

      // 3. Produtos, variantes e templates
      for (const [position, p] of PRODUTOS.entries()) {
        const dados = {
          name: p.name,
          description: p.description,
          basePrice: new Prisma.Decimal(p.basePrice),
          // Gravado sempre de forma explícita: o default do banco é true.
          isCustomizable: p.isCustomizable,
          artKey: p.artKey,
          capacity: p.capacity,
          highlight: p.highlight,
          variantLabel: p.variantLabel,
          position,
          externalCode: p.sku,
          categoryId: categoriaId.get(p.categoria)!,
        };
        const produto = await tx.product.upsert({
          where: { slug: p.slug },
          create: { slug: p.slug, ...dados },
          update: dados,
        });

        // upsert não serve aqui: o unique composto tem size nulo em vários produtos.
        for (const v of variantesDe(p)) {
          const colorId = corId.get(v.cor)!;
          const existente = await tx.productVariant.findFirst({
            where: { productId: produto.id, colorId, size: v.size },
            select: { id: true },
          });
          if (!existente) {
            await tx.productVariant.create({
              data: {
                productId: produto.id,
                colorId,
                size: v.size,
                stock: ESTOQUE_INICIAL,
              },
            });
          }
          // Variante existente: não mexe no estoque (a Layne pode ter ajustado).
        }

        const tpl = templateDe(p);
        if (tpl) {
          const existente = await tx.designTemplate.findFirst({
            where: { productId: produto.id, name: tpl.name },
            select: { id: true },
          });
          if (existente) {
            await tx.designTemplate.update({
              where: { id: existente.id },
              data: tpl,
            });
          } else {
            await tx.designTemplate.create({
              data: { productId: produto.id, ...tpl },
            });
          }
        }
      }
    },
    { timeout: 120_000 },
  );

  const [cores, categorias, produtos, variantes, templates] = await Promise.all(
    [
      prisma.color.count(),
      prisma.category.count(),
      prisma.product.count(),
      prisma.productVariant.count(),
      prisma.designTemplate.count(),
    ],
  );
  console.log({ cores, categorias, produtos, variantes, templates });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
