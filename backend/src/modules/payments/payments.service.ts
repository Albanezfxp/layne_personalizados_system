import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
import type {
  CreatePaymentDto,
  ListPaymentsQuery,
  UpdatePaymentDto,
} from './payments.schema.js';

/** Unidades a descontar por variante (itens da mesma variante somados). */
function baixasDeEstoque(
  itens: Array<{
    variantId: string | null;
    quantity: number;
    variant?: { product: { onDemand: boolean } } | null;
  }>,
): Array<[string, number]> {
  const total = new Map<string, number>();
  for (const { variantId, quantity, variant } of itens) {
    // Produto sob demanda não tem baixa de estoque.
    if (variant?.product.onDemand) continue;
    if (variantId) total.set(variantId, (total.get(variantId) ?? 0) + quantity);
  }
  return [...total];
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: EmailDispatcherService,
    private readonly painel: PainelEventosService,
  ) {}

  async findAll(query: ListPaymentsQuery) {
    const args = {
      where: {
        ...(query.orderId && { orderId: query.orderId }),
        ...(query.status && { status: query.status }),
        ...(query.method && { method: query.method }),
      },
      orderBy: { createdAt: 'desc' },
    } satisfies Prisma.PaymentFindManyArgs;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({ ...args, ...toSkipTake(query) }),
      this.prisma.payment.count({ where: args.where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Pagamento não encontrado');
    return payment;
  }

  async create(dto: CreatePaymentDto) {
    try {
      return await this.prisma.payment.create({
        data: {
          orderId: dto.orderId,
          gateway: dto.gateway,
          externalId: dto.externalId,
          method: dto.method,
          status: dto.status,
          amount: dto.amount,
          pixCode: dto.pixCode,
          pixExpiresAt: dto.pixExpiresAt,
        },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async update(id: string, dto: UpdatePaymentDto) {
    // Confirmar o pagamento passa sempre pelo markAsPaid: é ele que atualiza o pedido
    // (paymentStatus) e cria o e-mail de confirmação. Aqui o status PAGO não é gravado direto.
    if (dto.status === 'PAGO') {
      const resto = { ...dto };
      delete resto.status;
      const pago = await this.markAsPaid(id);
      return Object.keys(resto).length > 0 ? this.salvar(id, resto) : pago;
    }
    return this.salvar(id, dto);
  }

  private async salvar(id: string, dto: UpdatePaymentDto) {
    const { webhookPayload, ...rest } = dto;
    try {
      return await this.prisma.payment.update({
        where: { id },
        data: {
          ...rest,
          ...(webhookPayload !== undefined && {
            webhookPayload:
              webhookPayload === null
                ? Prisma.JsonNull
                : (webhookPayload as Prisma.InputJsonValue),
          }),
        },
      });
    } catch (e) {
      this.handleError(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.payment.delete({ where: { id } });
    } catch (e) {
      this.handleError(e);
    }
  }

  // Marca o pagamento e o pedido como PAGO (não altera Order.status) e baixa o estoque
  async markAsPaid(id: string) {
    const payment = await this.findOne(id);
    // Só avisa o cliente na primeira confirmação (o gateway pode repetir o webhook).
    const pedido = await this.prisma.order.findUnique({
      where: { id: payment.orderId },
      include: {
        customer: { select: { email: true } },
        items: {
          select: {
            variantId: true,
            quantity: true,
            variant: { select: { product: { select: { onDemand: true } } } },
          },
        },
      },
    });
    try {
      const operacoes = [
        this.prisma.payment.update({
          where: { id },
          data: { status: 'PAGO', paidAt: new Date() },
        }),
        this.prisma.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: 'PAGO' },
        }),
      ] as const;
      if (!pedido || pedido.paymentStatus === 'PAGO') {
        const [updated] = await this.prisma.$transaction([...operacoes]);
        return updated;
      }
      // A notificação nasce na mesma transação do pagamento; o upsert evita duplicar.
      const dedupeKey = `confirmado:${payment.orderId}`;
      // A ordem importa: o resultado é lido por posição (pagamento, pedido, notificação).
      const [updated, , notificacao] = await this.prisma.$transaction([
        ...operacoes,
        this.prisma.notification.upsert({
          where: { dedupeKey },
          update: {},
          create: {
            orderId: payment.orderId,
            type: 'PEDIDO_CONFIRMADO',
            recipient: pedido.customer.email,
            dedupeKey,
          },
        }),
        // Baixa do estoque só na primeira confirmação (o gateway pode repetir o webhook),
        // na mesma transação: pedido pago e estoque descontado andam juntos.
        // Itens sem variante (pedidos antigos) não mexem no estoque.
        ...baixasDeEstoque(pedido.items).map(([variantId, quantidade]) =>
          this.prisma.productVariant.update({
            where: { id: variantId },
            data: { stock: { decrement: quantidade } },
          }),
        ),
      ]);
      void this.emails.dispatch(notificacao.id);
      // Depois do commit: o painel já encontra a venda quando buscar.
      this.painel.emitir('venda');
      return updated;
    } catch (e) {
      this.handleError(e);
    }
  }

  private handleError(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Pagamento não encontrado');
      if (e.code === 'P2002')
        throw new ConflictException(
          'Pagamento já registrado para este id do gateway',
        );
      if (e.code === 'P2003')
        throw new BadRequestException('Pedido informado não existe');
    }
    throw e;
  }
}
