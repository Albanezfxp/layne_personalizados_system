import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { CIDADES_ATENDIDAS, normalizarNome } from './normalizar-nome.js';
import type {
  CreateNeighborhoodDto,
  CreateShippingZoneDto,
  MoveNeighborhoodsDto,
  SetNeighborhoodsActiveDto,
  UpdateNeighborhoodDto,
  UpdateShippingZoneDto,
} from './shipping-zones.schema.js';

/** Janela dos números do painel (pedidos e frete arrecadado). */
const DIAS_RESUMO = 30;

const MSG_FORA_DA_AREA =
  'Entregamos só em Cabedelo e João Pessoa. Confira a cidade e o bairro.';

export interface FreteDoBairro {
  /** Valor do frete, decimal com 2 casas ("6.00"). */
  valor: string;
  zoneId: string;
  prazoDias: number | null;
}

@Injectable()
export class ShippingZonesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bairros que o checkout aceita hoje: bairro ativo dentro de um grupo ativo. */
  async areaEntrega() {
    const bairros = await this.prisma.shippingNeighborhood.findMany({
      where: { active: true, zone: { active: true } },
      include: { zone: true },
      orderBy: [{ city: 'asc' }, { name: 'asc' }],
    });
    return bairros.map((b) => ({
      cidade: b.city,
      bairro: b.name,
      valor: b.zone.fee.toFixed(2),
      aConfirmar: b.zone.aConfirmar,
      prazoDias: b.zone.estimatedDays,
    }));
  }

  /** Frete do servidor para o endereço; 400 se o bairro não é atendido. */
  async freteDe(cidade: string, bairro: string): Promise<FreteDoBairro> {
    const cidadeKey = normalizarNome(cidade);
    const cidadeCerta = CIDADES_ATENDIDAS.find(
      (c) => normalizarNome(c) === cidadeKey,
    );
    if (!cidadeCerta) throw new BadRequestException(MSG_FORA_DA_AREA);

    const atendido = await this.prisma.shippingNeighborhood.findFirst({
      where: {
        city: cidadeCerta,
        nameKey: normalizarNome(bairro),
        active: true,
        zone: { active: true },
      },
      include: { zone: true },
    });
    if (!atendido) throw new BadRequestException(MSG_FORA_DA_AREA);

    return {
      valor: atendido.zone.fee.toFixed(2),
      zoneId: atendido.zone.id,
      prazoDias: atendido.zone.estimatedDays,
    };
  }

  /**
   * Grupos, bairros e números da aba Frete e retirada. Os dados da retirada em si
   * (ativa, endereço, horário) ficam em Configurações (`/settings`).
   */
  async painel() {
    const desde = new Date(Date.now() - DIAS_RESUMO * 86_400_000);
    // Mesmo critério das vendas do painel: só pedido pago.
    const pagosNoPeriodo = {
      paymentStatus: 'PAGO',
      createdAt: { gte: desde },
    } satisfies Prisma.OrderWhereInput;

    const [grupos, bairros, entregas, retiradas, porBairro] = await Promise.all(
      [
        this.prisma.shippingZone.findMany({ orderBy: { name: 'asc' } }),
        this.prisma.shippingNeighborhood.findMany({
          include: { zone: true },
          orderBy: [{ city: 'asc' }, { name: 'asc' }],
        }),
        this.prisma.order.aggregate({
          where: { ...pagosNoPeriodo, deliveryType: 'ENTREGA' },
          _count: { _all: true },
          _sum: { shippingFee: true },
        }),
        this.prisma.order.count({
          where: { ...pagosNoPeriodo, deliveryType: 'RETIRADA' },
        }),
        this.prisma.order.groupBy({
          by: ['addressCity', 'addressNeighborhood'],
          where: { ...pagosNoPeriodo, deliveryType: 'ENTREGA' },
          _count: { _all: true },
        }),
      ],
    );

    const pedidosDe = new Map<string, number>();
    for (const p of porBairro) {
      if (!p.addressCity || !p.addressNeighborhood) continue;
      const chave = `${normalizarNome(p.addressCity)}|${normalizarNome(p.addressNeighborhood)}`;
      pedidosDe.set(chave, (pedidosDe.get(chave) ?? 0) + p._count._all);
    }

    const atendidos = bairros.filter((b) => b.active && b.zone.active);
    return {
      grupos: grupos.map((g) => {
        const doGrupo = bairros.filter((b) => b.zoneId === g.id);
        return {
          id: g.id,
          nome: g.name,
          valor: g.fee.toFixed(2),
          prazoDias: g.estimatedDays,
          aConfirmar: g.aConfirmar,
          ativo: g.active,
          bairros: doGrupo.length,
          cidades: [...new Set(doGrupo.map((b) => b.city))],
        };
      }),
      bairros: bairros.map((b) => ({
        id: b.id,
        cidade: b.city,
        nome: b.name,
        ativo: b.active,
        grupoId: b.zone.id,
        grupo: b.zone.name,
        grupoAtivo: b.zone.active,
        valor: b.zone.fee.toFixed(2),
        prazoDias: b.zone.estimatedDays,
        aConfirmar: b.zone.aConfirmar,
        pedidos: pedidosDe.get(`${normalizarNome(b.city)}|${b.nameKey}`) ?? 0,
      })),
      resumo: {
        dias: DIAS_RESUMO,
        bairrosAtendidos: atendidos.length,
        bairrosAConfirmar: atendidos.filter((b) => b.zone.aConfirmar).length,
        grupos: grupos.length,
        entregas: entregas._count._all,
        retiradas,
        freteArrecadado: (
          entregas._sum.shippingFee ?? new Prisma.Decimal(0)
        ).toFixed(2),
      },
    };
  }

  async criarGrupo(dto: CreateShippingZoneDto) {
    return this.prisma.shippingZone.create({ data: this.dadosDoGrupo(dto) });
  }

  async atualizarGrupo(id: string, dto: UpdateShippingZoneDto) {
    try {
      return await this.prisma.shippingZone.update({
        where: { id },
        data: {
          ...dto,
          // `undefined` mantém; `null` limpa o prazo.
          estimatedDays: dto.estimatedDays,
        },
      });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  /** Só apaga grupo vazio e sem pedidos: o frete de um pedido antigo não pode sumir. */
  async removerGrupo(id: string) {
    return this.prisma.$transaction(async (tx) => {
      const grupo = await tx.shippingZone.findUnique({
        where: { id },
        include: { _count: { select: { neighborhoods: true, orders: true } } },
      });
      if (!grupo) throw new NotFoundException('Grupo de frete não encontrado');
      if (grupo._count.neighborhoods > 0) {
        throw new ConflictException(
          'Mova os bairros deste grupo para outro antes de excluí-lo.',
        );
      }
      if (grupo._count.orders > 0) {
        throw new ConflictException(
          'Este grupo já tem pedidos. Desative-o em vez de excluir.',
        );
      }
      await tx.shippingZone.delete({ where: { id } });
      return { id };
    });
  }

  /** Move bairros para um grupo existente ou para um grupo novo, tudo ou nada. */
  async moverBairros(dto: MoveNeighborhoodsDto) {
    const ids = [...new Set(dto.ids)];
    return this.prisma.$transaction(async (tx) => {
      const achados = await tx.shippingNeighborhood.count({
        where: { id: { in: ids } },
      });
      if (achados !== ids.length) {
        throw new NotFoundException(
          'Algum bairro selecionado não existe mais.',
        );
      }

      let zoneId = dto.zoneId;
      if (dto.newZone) {
        zoneId = (
          await tx.shippingZone.create({ data: this.dadosDoGrupo(dto.newZone) })
        ).id;
      } else if (
        !(await tx.shippingZone.findUnique({ where: { id: zoneId } }))
      ) {
        throw new NotFoundException('Grupo de frete não encontrado');
      }

      const { count } = await tx.shippingNeighborhood.updateMany({
        where: { id: { in: ids } },
        data: { zoneId },
      });
      return { movidos: count, zoneId: zoneId! };
    });
  }

  /** Cadastra um bairro atendido. Um bairro só existe uma vez por cidade (sem acento nem caixa). */
  async criarBairro(dto: CreateNeighborhoodDto) {
    const grupo = await this.prisma.shippingZone.findUnique({
      where: { id: dto.zoneId },
    });
    if (!grupo) throw new NotFoundException('Grupo de frete não encontrado');
    try {
      return await this.prisma.shippingNeighborhood.create({
        data: {
          city: dto.city,
          name: dto.name,
          nameKey: normalizarNome(dto.name),
          zoneId: dto.zoneId,
        },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          `${dto.name} já está cadastrado em ${dto.city}.`,
        );
      }
      throw e;
    }
  }

  /** Liga ou desliga os bairros de uma vez. Tudo ou nada: um id inexistente cancela. */
  async definirSituacaoBairros(dto: SetNeighborhoodsActiveDto) {
    const ids = [...new Set(dto.ids)];
    return this.prisma.$transaction(async (tx) => {
      const achados = await tx.shippingNeighborhood.count({
        where: { id: { in: ids } },
      });
      if (achados !== ids.length) {
        throw new NotFoundException(
          'Algum bairro selecionado não existe mais.',
        );
      }
      const { count } = await tx.shippingNeighborhood.updateMany({
        where: { id: { in: ids } },
        data: { active: dto.active },
      });
      return { alterados: count };
    });
  }

  async atualizarBairro(id: string, dto: UpdateNeighborhoodDto) {
    try {
      return await this.prisma.shippingNeighborhood.update({
        where: { id },
        data: { active: dto.active },
      });
    } catch (e) {
      this.tratarErro(e);
    }
  }

  private dadosDoGrupo(
    dto: CreateShippingZoneDto,
  ): Prisma.ShippingZoneCreateInput {
    return {
      name: dto.name,
      fee: dto.fee,
      estimatedDays: dto.estimatedDays ?? null,
      aConfirmar: dto.aConfirmar,
      active: dto.active,
    };
  }

  private tratarErro(e: unknown): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2025'
    ) {
      throw new NotFoundException('Registro de frete não encontrado');
    }
    throw e;
  }
}
