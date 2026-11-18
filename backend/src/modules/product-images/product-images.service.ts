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
  CreateProductImageDto,
  ListProductImagesQuery,
  UpdateProductImageDto,
} from './product-images.schema.js';

@Injectable()
export class ProductImagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductImagesQuery) {
    const args = {
      where: query.productId ? { productId: query.productId } : undefined,
      orderBy: { order: 'asc' },
    } satisfies Prisma.ProductImageFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.productImage.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.productImage.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const image = await this.prisma.productImage.findUnique({ where: { id } });
    if (!image) throw new NotFoundException('Imagem do produto não encontrada');
    return image;
  }

  async create(data: CreateProductImageDto) {
    try {
      return await this.prisma.productImage.create({ data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, data: UpdateProductImageDto) {
    try {
      return await this.prisma.productImage.update({ where: { id }, data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.productImage.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  // Traduz erros do Prisma para exceções HTTP.
  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Imagem do produto não encontrada');
      if (e.code === 'P2002') throw new ConflictException('Registro duplicado');
      if (e.code === 'P2003')
        throw new BadRequestException('Produto informado não existe');
    }
    throw e;
  }
}
