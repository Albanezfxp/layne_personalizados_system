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
  CreateNotificationDto,
  ListNotificationsQuery,
  UpdateNotificationDto,
} from './notifications.schema.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListNotificationsQuery) {
    const args = {
      where: {
        ...(query.orderId && { orderId: query.orderId }),
        ...(query.status && { status: query.status }),
        ...(query.type && { type: query.type }),
      },
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.NotificationFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.notification.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const item = await this.prisma.notification.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Notificação não encontrada.');
    return item;
  }

  create(data: CreateNotificationDto) {
    return this.run(() => this.prisma.notification.create({ data }));
  }

  update(id: string, data: UpdateNotificationDto) {
    return this.run(() =>
      this.prisma.notification.update({ where: { id }, data }),
    );
  }

  remove(id: string) {
    return this.run(() => this.prisma.notification.delete({ where: { id } }));
  }

  markSent(id: string, providerMessageId?: string) {
    return this.run(() =>
      this.prisma.notification.update({
        where: { id },
        data: {
          status: 'ENVIADO',
          sentAt: new Date(),
          error: null,
          ...(providerMessageId && { providerMessageId }),
        },
      }),
    );
  }

  markFailed(id: string, error: string) {
    return this.run(() =>
      this.prisma.notification.update({
        where: { id },
        data: { status: 'FALHOU', error },
      }),
    );
  }

  // Traduz erros conhecidos do Prisma para exceções HTTP.
  private async run<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2025')
          throw new NotFoundException('Notificação não encontrada.');
        if (e.code === 'P2002')
          throw new ConflictException('Registro duplicado.');
        if (e.code === 'P2003')
          throw new BadRequestException('Pedido informado não existe.');
      }
      throw e;
    }
  }
}
