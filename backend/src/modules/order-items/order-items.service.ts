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
  CreateOrderItemInput,
  ListOrderItemsQuery,
  UpdateOrderItemInput,
} from './order-items.schema.js';

@Injectable()
export class OrderItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filtros: ListOrderItemsQuery) {
    const args = {
      where: {
        ...(filtros.orderId && { orderId: filtros.orderId }),
        ...(filtros.variantId && { variantId: filtros.variantId }),
      },
    } satisfies Prisma.OrderItemFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.orderItem.findMany({ ...args, ...toSkipTake(filtros) }),
      this.prisma.orderItem.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, filtros);
  }

  async findOne(id: string) {
    const item = await this.prisma.orderItem.findUnique({
      where: { id },
      include: { customization: true },
    });
    if (!item) throw new NotFoundException('Item do pedido não encontrado');
    return item;
  }

  async create(dados: CreateOrderItemInput) {
    const totalPrice =
      dados.totalPrice !== undefined
        ? new Prisma.Decimal(dados.totalPrice)
        : new Prisma.Decimal(dados.unitPrice).mul(dados.quantity);
    try {
      return await this.prisma.orderItem.create({
        data: {
          ...dados,
          unitPrice: new Prisma.Decimal(dados.unitPrice),
          totalPrice,
        },
      });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  async update(id: string, dados: UpdateOrderItemInput) {
    const data: Prisma.OrderItemUncheckedUpdateInput = { ...dados };
    if (dados.unitPrice !== undefined)
      data.unitPrice = new Prisma.Decimal(dados.unitPrice);

    if (dados.totalPrice !== undefined) {
      data.totalPrice = new Prisma.Decimal(dados.totalPrice);
    } else if (dados.unitPrice !== undefined || dados.quantity !== undefined) {
      // Recalcula o total do item a partir dos valores atuais + alterados.
      const atual = await this.prisma.orderItem.findUnique({ where: { id } });
      if (!atual) throw new NotFoundException('Item do pedido não encontrado');
      const unit = new Prisma.Decimal(dados.unitPrice ?? atual.unitPrice);
      data.totalPrice = unit.mul(dados.quantity ?? atual.quantity);
    }

    try {
      return await this.prisma.orderItem.update({ where: { id }, data });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.orderItem.delete({ where: { id } });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  // Traduz erros conhecidos do Prisma para exceções HTTP.
  private tratarErro(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Item do pedido não encontrado');
      if (e.code === 'P2002') throw new ConflictException('Registro duplicado');
      if (e.code === 'P2003')
        throw new BadRequestException(
          'Pedido ou variante informado não existe',
        );
    }
    throw e;
  }
}
