import {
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
import { proximoSlugLivre, slugify } from '../../common/slug/slug.js';
import type {
  CreateColorInput,
  ListColorsQuery,
  UpdateColorInput,
} from './colors.schema.js';

@Injectable()
export class ColorsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListColorsQuery) {
    const where: Prisma.ColorWhereInput =
      query.active !== undefined ? { active: query.active } : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.color.findMany({
        where,
        orderBy: [{ order: 'asc' }, { name: 'asc' }],
        ...toSkipTake(query),
      }),
      this.prisma.color.count({ where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const color = await this.prisma.color.findUnique({ where: { id } });
    if (!color) throw new NotFoundException('Cor não encontrada.');
    return color;
  }

  /** Gera o slug a partir do nome; se já existir (ex.: cor renomeada), usa "rosa-2". */
  async create(data: CreateColorInput) {
    const base = slugify(data.name, 'cor');
    const existentes = await this.prisma.color.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const slug = proximoSlugLivre(
      base,
      existentes.map((c) => c.slug),
    );
    try {
      return await this.prisma.color.create({ data: { ...data, slug } });
    } catch (e) {
      this.handleError(e);
    }
  }

  /** Renomear não muda o slug. */
  async update(id: string, data: UpdateColorInput) {
    try {
      return await this.prisma.color.update({ where: { id }, data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.color.delete({ where: { id } });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(
          'Esta cor está em uso por variantes ou fotos. Desative-a em vez de excluir.',
        );
      }
      this.handleError(e);
    }
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025') throw new NotFoundException('Cor não encontrada.');
      if (e.code === 'P2002')
        throw new ConflictException('Já existe uma cor com esse nome.');
    }
    throw e;
  }
}
