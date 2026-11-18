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
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from './categories.schema.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListCategoriesQuery) {
    const where: Prisma.CategoryWhereInput = {};
    if (query.parentId) where.parentId = query.parentId;
    else if (query.root) where.parentId = null;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        where,
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
        ...toSkipTake(query),
      }),
      this.prisma.category.count({ where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        parent: true,
        children: { orderBy: [{ order: 'asc' }, { name: 'asc' }] },
      },
    });
    if (!category) throw new NotFoundException('Categoria não encontrada.');
    return category;
  }

  async create(data: CreateCategoryInput) {
    try {
      return await this.prisma.category.create({ data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, data: UpdateCategoryInput) {
    if (data.parentId && data.parentId === id) {
      throw new BadRequestException(
        'Uma categoria não pode ser pai de si mesma.',
      );
    }
    try {
      return await this.prisma.category.update({ where: { id }, data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.category.delete({ where: { id } });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(
          'Não é possível excluir a categoria: há produtos ou subcategorias vinculados a ela.',
        );
      }
      this.handleError(e);
    }
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Categoria não encontrada.');
      if (e.code === 'P2002') {
        throw new ConflictException('Já existe uma categoria com este slug.');
      }
      if (e.code === 'P2003') {
        throw new BadRequestException('A categoria pai informada não existe.');
      }
    }
    throw e;
  }
}
