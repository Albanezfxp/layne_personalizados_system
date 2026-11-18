import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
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

/** Gera um slug (minúsculas, sem acentos, hífens) a partir de um texto. */
function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'produto'
  );
}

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
    const base = slugify(name);
    const existing = await this.prisma.product.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const taken = new Set(existing.map((p) => p.slug));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n++;
    return `${base}-${n}`;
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
