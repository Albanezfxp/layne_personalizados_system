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
import { StorageService } from '../storage/storage.service.js';
import type {
  CreateArtFileDto,
  CreateFromRascunhoDto,
  ListArtFilesQuery,
  UpdateArtFileDto,
} from './art-files.schema.js';

@Injectable()
export class ArtFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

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

  /** Promove o rascunho do R2 para artes/{pedidoId}/ e registra o ArtFile. */
  async createFromRascunho(dto: CreateFromRascunhoDto) {
    const customization = await this.prisma.itemCustomization.findUnique({
      where: { id: dto.customizationId },
      select: { orderItem: { select: { orderId: true } } },
    });
    if (!customization) {
      throw new BadRequestException('Personalização informada não existe.');
    }
    const objeto = await this.storage.promoverRascunho(
      dto.chaveRascunho,
      customization.orderItem.orderId,
    );
    try {
      return await this.prisma.artFile.create({
        data: {
          customizationId: dto.customizationId,
          type: dto.type,
          storagePath: objeto.chave,
          mimeType: objeto.contentType,
          sizeBytes: objeto.tamanho,
          width: dto.width ?? null,
          height: dto.height ?? null,
        },
      });
    } catch (e) {
      throw this.translate(e);
    }
  }

  /**
   * URL temporária de um arquivo gravado. O preview (só exibição) recebe a URL estável e com
   * cache; a arte em alta e os originais, uma URL nova e curta a cada pedido.
   */
  async urlDownload(id: string) {
    const arte = await this.findOne(id);
    const assinada =
      arte.type === 'PREVIEW'
        ? await this.storage.gerarUrlPreview(arte.storagePath)
        : await this.storage.gerarUrlDownload(arte.storagePath);
    return { ...assinada, mimeType: arte.mimeType };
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
