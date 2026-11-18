import {
  BadRequestException,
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
  CreateOrderStatusHistoryDto,
  ListOrderStatusHistoryQuery,
} from './order-status-history.schema.js';

@Injectable()
export class OrderStatusHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListOrderStatusHistoryQuery) {
    const args = {
      where: query.orderId ? { orderId: query.orderId } : undefined,
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.OrderStatusHistoryFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.orderStatusHistory.findMany({
        ...args,
        ...toSkipTake(query),
      }),
      this.prisma.orderStatusHistory.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const item = await this.prisma.orderStatusHistory.findUnique({
      where: { id },
    });
    if (!item)
      throw new NotFoundException('Histórico de status não encontrado.');
    return item;
  }

  async create(data: CreateOrderStatusHistoryDto) {
    try {
      return await this.prisma.orderStatusHistory.create({ data });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new BadRequestException('Pedido informado não existe.');
      }
      throw e;
    }
  }
}
