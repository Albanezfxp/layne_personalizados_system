import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import {
  mapearCategoria,
  mapearCor,
  mapearProduto,
  type ProdutoBanco,
} from './catalog.mapper.js';

// Variantes na ordem das cores (Color.order) e depois das opções.
const include = {
  category: { select: { slug: true } },
  variants: {
    where: { active: true },
    include: { color: true },
    orderBy: [{ color: { order: 'asc' } }, { createdAt: 'asc' }],
  },
  designTemplates: { orderBy: { createdAt: 'asc' }, take: 1 },
} satisfies Prisma.ProductInclude;

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async catalogo() {
    const [categorias, cores, produtos, inativos] = await Promise.all([
      this.prisma.category.findMany({
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.color.findMany({
        where: { active: true },
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.product.findMany({
        where: { active: true },
        include,
        orderBy: [{ category: { order: 'asc' } }, { position: 'asc' }],
      }),
      this.prisma.product.findMany({
        where: { active: false },
        select: { slug: true, externalCode: true },
      }),
    ]);
    return {
      categorias: categorias.map(mapearCategoria),
      cores: cores.map(mapearCor),
      produtos: (produtos as unknown as ProdutoBanco[]).map(mapearProduto),
      // Ocultos pela Layne no painel: o front não os mostra nem a partir do catálogo fixo.
      ocultos: inativos.flatMap((p) => [p.slug, p.externalCode ?? p.slug]),
    };
  }

  async produto(slug: string) {
    const produto = await this.prisma.product.findFirst({
      where: { slug, active: true },
      include,
    });
    if (!produto) throw new NotFoundException('Produto não encontrado.');
    return mapearProduto(produto as unknown as ProdutoBanco);
  }
}
