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
  CreateItemCustomizationDto,
  ListItemCustomizationsQuery,
  UpdateItemCustomizationDto,
} from './item-customizations.schema.js';

const NAO_ENCONTRADO = 'Personalização não encontrada';

@Injectable()
export class ItemCustomizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListItemCustomizationsQuery) {
    const args = {
      where: query.orderItemId ? { orderItemId: query.orderItemId } : undefined,
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.ItemCustomizationFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.itemCustomization.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.itemCustomization.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const item = await this.prisma.itemCustomization.findUnique({
      where: { id },
      include: { files: true, approvals: true },
    });
    if (!item) throw new NotFoundException(NAO_ENCONTRADO);
    return item;
  }

  async findByOrderItem(orderItemId: string) {
    const item = await this.prisma.itemCustomization.findUnique({
      where: { orderItemId },
      include: { files: true, approvals: true },
    });
    if (!item) {
      throw new NotFoundException(
        'Este item do pedido não possui personalização',
      );
    }
    return item;
  }

  async create(dto: CreateItemCustomizationDto) {
    const { designJson, ...rest } = dto;
    try {
      return await this.prisma.itemCustomization.create({
        data: {
          ...rest,
          ...(designJson !== undefined && {
            designJson: this.toJson(designJson),
          }),
        },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdateItemCustomizationDto) {
    const { designJson, ...rest } = dto;

    // Garante a regra de modo mesmo quando só um dos campos vem no PATCH.
    if (dto.mode !== undefined || designJson !== undefined) {
      const atual = await this.prisma.itemCustomization.findUnique({
        where: { id },
        select: { mode: true },
      });
      if (!atual) throw new NotFoundException(NAO_ENCONTRADO);
      const modo = dto.mode ?? atual.mode;
      if (
        modo === 'UPLOAD_SIMPLES' &&
        designJson !== undefined &&
        designJson !== null
      ) {
        throw new BadRequestException(
          'O modo UPLOAD_SIMPLES não permite designJson',
        );
      }
    }

    try {
      return await this.prisma.itemCustomization.update({
        where: { id },
        data: {
          ...rest,
          ...(designJson !== undefined && {
            designJson: this.toJson(designJson),
          }),
          // Mudar para UPLOAD_SIMPLES limpa o designJson existente.
          ...(dto.mode === 'UPLOAD_SIMPLES' &&
            designJson === undefined && { designJson: Prisma.DbNull }),
        },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.itemCustomization.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  // null explícito vira NULL no banco; demais valores seguem como JSON.
  private toJson(valor: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
    return valor === null ? Prisma.DbNull : (valor as Prisma.InputJsonValue);
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025') throw new NotFoundException(NAO_ENCONTRADO);
      if (e.code === 'P2002') {
        throw new ConflictException('Este item já possui personalização');
      }
      if (e.code === 'P2003') {
        throw new BadRequestException('Item do pedido inválido ou inexistente');
      }
    }
    throw e;
  }
}
