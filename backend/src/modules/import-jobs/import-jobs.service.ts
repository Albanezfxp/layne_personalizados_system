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
  CreateImportJobDto,
  ListImportJobsQuery,
  UpdateImportJobDto,
} from './import-jobs.schema.js';

@Injectable()
export class ImportJobsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListImportJobsQuery) {
    const args = {
      where: query.status ? { status: query.status } : undefined,
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.ImportJobFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.importJob.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.importJob.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const job = await this.prisma.importJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Importação não encontrada.');
    return job;
  }

  async create(dto: CreateImportJobDto) {
    try {
      return await this.prisma.importJob.create({
        data: { ...dto, errors: dto.errors },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdateImportJobDto) {
    const { errors, ...rest } = dto;
    try {
      return await this.prisma.importJob.update({
        where: { id },
        data: {
          ...rest,
          ...(errors === undefined
            ? {}
            : { errors: errors === null ? Prisma.JsonNull : errors }),
        },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.importJob.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Importação não encontrada.');
      if (e.code === 'P2002')
        throw new ConflictException('Registro duplicado.');
      if (e.code === 'P2003')
        throw new BadRequestException('Referência inválida.');
    }
    throw e;
  }
}
