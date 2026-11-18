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
  CreateCustomerInput,
  ListCustomersQuery,
  UpdateCustomerInput,
} from './customers.schema.js';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListCustomersQuery) {
    const { q } = query;
    const digits = q?.replace(/\D/g, '');
    const where: Prisma.CustomerWhereInput = q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            ...(digits ? [{ whatsapp: { contains: digits } }] : []),
          ],
        }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...toSkipTake(query),
      }),
      this.prisma.customer.count({ where }),
    ]);

    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException('Cliente não encontrado');
    return customer;
  }

  async create(data: CreateCustomerInput) {
    try {
      return await this.prisma.customer.create({ data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, data: UpdateCustomerInput) {
    try {
      return await this.prisma.customer.update({ where: { id }, data });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.customer.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  /** Usado pelo checkout: reaproveita o cliente pelo e-mail e atualiza nome/whatsapp. */
  async upsertByEmail(data: CreateCustomerInput) {
    try {
      return await this.prisma.customer.upsert({
        where: { email: data.email },
        create: data,
        update: { name: data.name, whatsapp: data.whatsapp },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Cliente não encontrado');
      if (e.code === 'P2002')
        throw new ConflictException('Já existe um cliente com este e-mail');
      if (e.code === 'P2003') {
        throw new BadRequestException(
          'Operação inválida: há registros relacionados a este cliente (pedidos)',
        );
      }
    }
    throw e;
  }
}
