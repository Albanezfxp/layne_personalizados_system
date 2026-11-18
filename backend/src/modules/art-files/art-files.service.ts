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
  CreateArtFileDto,
  ListArtFilesQuery,
  UpdateArtFileDto,
} from './art-files.schema.js';

@Injectable()
export class ArtFilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListArtFilesQuery) {
    const args = {
      where: {
        ...(query.customizationId && {
          customizationId: query.customizationId,
        }),
        ...(query.type && { type: query.type }),
      },
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.ArtFileFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.artFile.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.artFile.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const artFile = await this.prisma.artFile.findUnique({ where: { id } });
    if (!artFile) throw this.notFound();
    return artFile;
  }

  async create(data: CreateArtFileDto) {
    try {
      return await this.prisma.artFile.create({ data });
    } catch (e) {
      throw this.translate(e);
    }
  }

  async update(id: string, data: UpdateArtFileDto) {
    try {
      return await this.prisma.artFile.update({ where: { id }, data });
    } catch (e) {
      throw this.translate(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.artFile.delete({ where: { id } });
    } catch (e) {
      throw this.translate(e);
    }
  }

  private notFound() {
    return new NotFoundException('Arquivo de arte não encontrado.');
  }

  // Converte erros conhecidos do Prisma em exceções HTTP.
  private translate(e: unknown): unknown {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      switch (e.code) {
        case 'P2025':
          return this.notFound();
        case 'P2002':
          return new ConflictException(
            'Já existe um arquivo de arte com esses dados.',
          );
        case 'P2003':
          return new BadRequestException(
            'Personalização informada não existe.',
          );
      }
    }
    return e;
  }
}
