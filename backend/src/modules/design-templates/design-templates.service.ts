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
  CreateDesignTemplateDto,
  ListDesignTemplatesQuery,
  UpdateDesignTemplateDto,
} from './design-templates.schema.js';

@Injectable()
export class DesignTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListDesignTemplatesQuery) {
    const where = query.productId ? { productId: query.productId } : undefined;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.designTemplate.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.designTemplate.count({ where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const item = await this.prisma.designTemplate.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Template de design não encontrado');
    return item;
  }

  async create(data: CreateDesignTemplateDto) {
    try {
      return await this.prisma.designTemplate.create({ data });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  async update(id: string, data: UpdateDesignTemplateDto) {
    try {
      return await this.prisma.designTemplate.update({ where: { id }, data });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.designTemplate.delete({ where: { id } });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  // Traduz erros conhecidos do Prisma para exceções HTTP
  private tratarErro(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Template de design não encontrado');
      if (e.code === 'P2002')
        throw new ConflictException(
          'Já existe um registro com esses valores únicos',
        );
      if (e.code === 'P2003')
        throw new BadRequestException(
          'Referência inválida: produto não encontrado',
        );
    }
    throw e;
  }
}
