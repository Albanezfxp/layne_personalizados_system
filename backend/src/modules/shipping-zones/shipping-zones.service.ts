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
import {
  validateZoneRules,
  type CreateShippingZoneDto,
  type ListShippingZonesQuery,
  type QuoteQuery,
  type UpdateShippingZoneDto,
} from './shipping-zones.schema.js';

/** Remove acentos, caixa e espaços extras para comparar bairros. */
function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

@Injectable()
export class ShippingZonesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListShippingZonesQuery) {
    const args = {
      where: query.active === undefined ? undefined : { active: query.active },
      orderBy: { name: 'asc' },
    } satisfies Prisma.ShippingZoneFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.shippingZone.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.shippingZone.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const zone = await this.prisma.shippingZone.findUnique({ where: { id } });
    if (!zone) throw new NotFoundException('Zona de entrega não encontrada');
    return zone;
  }

  async create(dto: CreateShippingZoneDto) {
    try {
      return await this.prisma.shippingZone.create({ data: dto });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdateShippingZoneDto) {
    const current = await this.findOne(id);

    // Reaplica as regras cruzadas sobre o registro já mesclado.
    const merged = {
      neighborhood:
        dto.neighborhood !== undefined
          ? dto.neighborhood
          : current.neighborhood,
      cepStart: dto.cepStart !== undefined ? dto.cepStart : current.cepStart,
      cepEnd: dto.cepEnd !== undefined ? dto.cepEnd : current.cepEnd,
    };
    const messages: string[] = [];
    validateZoneRules(merged, {
      addIssue: (issue) => messages.push(issue.message),
    });
    if (messages.length) throw new BadRequestException(messages);

    try {
      return await this.prisma.shippingZone.update({
        where: { id },
        data: dto,
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.shippingZone.delete({ where: { id } });
    } catch (e) {
      this.handleError(
        e,
        'Zona possui pedidos vinculados; desative-a em vez de excluir',
      );
    }
  }

  /** Cota o frete: primeiro por faixa de CEP, depois por bairro. */
  async quote(query: QuoteQuery) {
    const zones = await this.prisma.shippingZone.findMany({
      where: { active: true },
      orderBy: { name: 'asc' },
    });

    let zone = query.cep
      ? zones.find(
          (z) =>
            z.cepStart &&
            z.cepEnd &&
            query.cep! >= z.cepStart &&
            query.cep! <= z.cepEnd,
        )
      : undefined;

    if (!zone && query.neighborhood) {
      const wanted = normalizeText(query.neighborhood);
      zone = zones.find(
        (z) => z.neighborhood && normalizeText(z.neighborhood) === wanted,
      );
    }

    if (!zone) throw new NotFoundException('Não entregamos nessa região');
    return { zone, fee: zone.fee, estimatedDays: zone.estimatedDays };
  }

  private handleError(e: unknown, fkMessage = 'Referência inválida'): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Zona de entrega não encontrada');
      if (e.code === 'P2002')
        throw new ConflictException('Já existe uma zona com esses dados');
      if (e.code === 'P2003') throw new BadRequestException(fkMessage);
    }
    throw e;
  }
}
