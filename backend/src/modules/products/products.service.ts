import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { proximoSlugLivre, slugify } from '../../common/slug/slug.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
import { paraCentavos } from '../catalog/catalog.mapper.js';
import type {
  CreateProductDto,
  ListProductsQuery,
  UpdateProductDto,
} from './products.schema.js';

const detailInclude = {
  category: true,
  variants: true,
  images: { orderBy: { order: 'asc' } },
  designTemplates: true,
} satisfies Prisma.ProductInclude;

/** Janela das vendas mostradas na lista de produtos do painel. */
export const DIAS_VENDAS_PAINEL = 30;

/** Nome comparável: sem diferença de maiúsculas e espaços repetidos. */
function normalizarNome(nome: string): string {
  return nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

/** Linha da lista de produtos do painel. */
export interface ProdutoPainel {
  id: string;
  nome: string;
  sku: string | null;
  slug: string;
  artKey: string;
  capacidade: string | null;
  precoCentavos: number;
  ativo: boolean;
  /** Soma do estoque das variantes ativas. */
  estoque: number;
  /** Unidades em pedidos pagos nos últimos DIAS_VENDAS_PAINEL dias. */
  vendidos: number;
}

/** Gera um slug (minúsculas, sem acentos, hífens) a partir de um texto. */
@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductsQuery) {
    const { categoryId, active, isCustomizable, q } = query;

    const where: Prisma.ProductWhereInput = {
      ...(categoryId !== undefined && { categoryId }),
      ...(active !== undefined && { active }),
      ...(isCustomizable !== undefined && { isCustomizable }),
      ...(q && { name: { contains: q, mode: 'insensitive' } }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: { category: true },
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.product.count({ where }),
    ]);

    return buildPaginated(data, total, query);
  }

  /**
   * Lista do painel: todos os produtos (ativos ou não) com estoque somado e
   * unidades vendidas em pedidos pagos na janela. Só leitura.
   */
  async painel(agora = new Date()): Promise<ProdutoPainel[]> {
    const desde = new Date(agora.getTime() - DIAS_VENDAS_PAINEL * 86_400_000);
    const [produtos, vendas] = await Promise.all([
      this.prisma.product.findMany({
        orderBy: [{ position: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          name: true,
          slug: true,
          externalCode: true,
          artKey: true,
          capacity: true,
          basePrice: true,
          active: true,
          variants: { select: { id: true, stock: true, active: true } },
        },
      }),
      // Itens pagos na janela. Nem todo item guarda a variante (variantId vazio):
      // esses são casados pelo nome do produto gravado no pedido.
      this.prisma.orderItem.groupBy({
        by: ['variantId', 'productName'],
        where: {
          order: { paymentStatus: 'PAGO', createdAt: { gte: desde } },
        },
        _sum: { quantity: true },
      }),
    ]);

    const produtoDaVariante = new Map(
      produtos.flatMap((p) => p.variants.map((v) => [v.id, p.id] as const)),
    );
    // O nome no pedido pode vir com a capacidade ("Caneca de porcelana 325 ml").
    const produtoDoNome = new Map<string, string>();
    for (const p of produtos) {
      produtoDoNome.set(normalizarNome(p.name), p.id);
      if (p.capacity) {
        produtoDoNome.set(normalizarNome(`${p.name} ${p.capacity}`), p.id);
      }
    }

    const vendidos = new Map<string, number>();
    for (const v of vendas) {
      const id =
        (v.variantId && produtoDaVariante.get(v.variantId)) ??
        produtoDoNome.get(normalizarNome(v.productName));
      if (id)
        vendidos.set(id, (vendidos.get(id) ?? 0) + (v._sum.quantity ?? 0));
    }

    return produtos.map((p) => ({
      id: p.id,
      nome: p.name,
      sku: p.externalCode,
      slug: p.slug,
      artKey: p.artKey,
      capacidade: p.capacity,
      precoCentavos: paraCentavos(p.basePrice),
      ativo: p.active,
      estoque: p.variants
        .filter((v) => v.active)
        .reduce((t, v) => t + v.stock, 0),
      vendidos: vendidos.get(p.id) ?? 0,
    }));
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: detailInclude,
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }

  async findBySlug(slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: detailInclude,
    });
    if (!product) throw new NotFoundException('Produto não encontrado');
    return product;
  }

  async create(dto: CreateProductDto) {
    const slug = dto.slug ?? (await this.generateUniqueSlug(dto.name));
    try {
      return await this.prisma.product.create({
        data: {
          name: dto.name,
          slug,
          description: dto.description ?? null,
          basePrice: dto.basePrice,
          active: dto.active,
          isCustomizable: dto.isCustomizable,
          artKey: dto.artKey,
          capacity: dto.capacity ?? null,
          highlight: dto.highlight ?? null,
          variantLabel: dto.variantLabel ?? null,
          position: dto.position,
          externalCode: dto.externalCode ?? null,
          categoryId: dto.categoryId,
        },
        include: detailInclude,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdateProductDto) {
    try {
      return await this.prisma.product.update({
        where: { id },
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
          basePrice: dto.basePrice,
          active: dto.active,
          isCustomizable: dto.isCustomizable,
          artKey: dto.artKey,
          capacity: dto.capacity,
          highlight: dto.highlight,
          variantLabel: dto.variantLabel,
          position: dto.position,
          externalCode: dto.externalCode,
          categoryId: dto.categoryId,
        },
        include: detailInclude,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.product.delete({ where: { id } });
    } catch (e) {
      this.handleError(
        e,
        'Não é possível excluir o produto porque ele está vinculado a outros registros (ex.: pedidos). Desative-o em vez de excluir.',
      );
    }
  }

  /** Resolve colisão de slug com sufixo -2, -3, ... */
  private async generateUniqueSlug(name: string): Promise<string> {
    const base = slugify(name, 'produto');
    const existing = await this.prisma.product.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return proximoSlugLivre(
      base,
      existing.map((p) => p.slug),
    );
  }

  private handleError(e: unknown, fkMessage?: string): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      switch (e.code) {
        case 'P2025':
          throw new NotFoundException('Produto não encontrado');
        case 'P2002': {
          const target = (e.meta as { target?: string[] | string } | undefined)
            ?.target;
          const fields = Array.isArray(target) ? target.join(', ') : target;
          if (fields?.includes('externalCode')) {
            throw new ConflictException(
              'Já existe um produto com este código externo',
            );
          }
          throw new ConflictException('Já existe um produto com este slug');
        }
        case 'P2003':
          throw new BadRequestException(
            fkMessage ?? 'Categoria inválida: ela não existe',
          );
      }
    }
    throw e;
  }
}
