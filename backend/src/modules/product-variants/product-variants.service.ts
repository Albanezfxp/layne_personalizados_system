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
  AdjustStockDto,
  CreateProductVariantDto,
  ListProductVariantsQuery,
  UpdateProductVariantDto,
} from './product-variants.schema.js';

@Injectable()
export class ProductVariantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductVariantsQuery) {
    const args = {
      where: query.productId ? { productId: query.productId } : undefined,
      orderBy: { createdAt: 'asc' },
    } satisfies Prisma.ProductVariantFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.productVariant.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.productVariant.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const variant = await this.prisma.productVariant.findUnique({
      where: { id },
    });
    if (!variant) throw new NotFoundException('Variante não encontrada');
    return variant;
  }

  async create(data: CreateProductVariantDto) {
    // Unique composto com colunas nulas não é aplicado pelo Postgres: checa manualmente
    await this.assertNotDuplicated(
      data.productId,
      data.colorId ?? null,
      data.size ?? null,
    );
    try {
      return await this.prisma.productVariant.create({
        data: this.toData(data) as Prisma.ProductVariantUncheckedCreateInput,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, data: UpdateProductVariantDto) {
    const current = await this.findOne(id);
    if (
      data.productId !== undefined ||
      data.colorId !== undefined ||
      data.size !== undefined
    ) {
      await this.assertNotDuplicated(
        data.productId ?? current.productId,
        data.colorId !== undefined ? data.colorId : current.colorId,
        data.size !== undefined ? data.size : current.size,
        id,
      );
    }
    try {
      return await this.prisma.productVariant.update({
        where: { id },
        data: this.toData(data) as Prisma.ProductVariantUncheckedUpdateInput,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async adjustStock(id: string, { delta }: AdjustStockDto) {
    try {
      if (delta < 0) {
        // Decremento atômico: só aplica se o estoque for suficiente
        const result = await this.prisma.productVariant.updateMany({
          where: { id, stock: { gte: -delta } },
          data: { stock: { increment: delta } },
        });
        if (result.count === 0) {
          await this.findOne(id); // lança 404 se não existir
          throw new BadRequestException(
            'Estoque insuficiente para esta operação',
          );
        }
        return await this.findOne(id);
      }
      return await this.prisma.productVariant.update({
        where: { id },
        data: { stock: { increment: delta } },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.productVariant.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  private toData(data: CreateProductVariantDto | UpdateProductVariantDto) {
    const { price, ...rest } = data;
    return {
      ...rest,
      ...(price !== undefined && {
        price: price === null ? null : new Prisma.Decimal(price),
      }),
    };
  }

  private async assertNotDuplicated(
    productId: string,
    colorId: string | null,
    size: string | null,
    excludeId?: string,
  ) {
    const found = await this.prisma.productVariant.findFirst({
      where: {
        productId,
        colorId,
        size,
        ...(excludeId && { NOT: { id: excludeId } }),
      },
      select: { id: true },
    });
    if (found)
      throw new ConflictException('Variante já cadastrada para este produto');
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Variante não encontrada');
      if (e.code === 'P2002') {
        throw new ConflictException('Variante já cadastrada para este produto');
      }
      if (e.code === 'P2003')
        throw new BadRequestException('Produto ou cor informados não existem');
    }
    throw e;
  }
}
