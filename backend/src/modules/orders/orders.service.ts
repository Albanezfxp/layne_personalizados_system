import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import {
  buildPaginated,
  toSkipTake,
} from '../../common/pagination/pagination.js';
import { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import { STATUS_COM_EMAIL } from '../emails/mails/status-alterado.mail.js';
import { PainelEventosService } from '../painel-eventos/painel-eventos.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { ShippingZonesService } from '../shipping-zones/shipping-zones.service.js';
import { StorageService } from '../storage/storage.service.js';
import {
  camposEnderecoObrigatorios,
  type CreateOrderDto,
  type ListOrdersQuery,
  type UpdateOrderDto,
  type UpdateOrderStatusDto,
} from './orders.schema.js';

// Status que exigem pagamento confirmado.
const STATUS_EXIGEM_PAGAMENTO = ['EM_PRODUCAO', 'PRONTO', 'ENTREGUE'];

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: EmailDispatcherService,
    private readonly storage: StorageService,
    private readonly painel: PainelEventosService,
    private readonly settings: SettingsService,
    private readonly shipping: ShippingZonesService,
  ) {}

  /** O site esconde o que está desligado, mas a regra vale aqui: o navegador não é confiável. */
  private async conferirLojaAberta(
    entrega: CreateOrderDto['deliveryType'],
  ): Promise<void> {
    const loja = await this.settings.obter();
    if (loja.ordersPaused) {
      throw new ServiceUnavailableException(
        loja.pausedMessage ??
          'A loja não está recebendo novos pedidos agora. Volte em breve.',
      );
    }
    if (entrega === 'RETIRADA' && !loja.allowPickup) {
      throw new BadRequestException('A retirada na loja está indisponível.');
    }
    if (entrega === 'ENTREGA' && !loja.allowDelivery) {
      throw new BadRequestException('A entrega está indisponível.');
    }
  }

  async findAll(query: ListOrdersQuery) {
    const { status, paymentStatus, customerId, deliveryType } = query;
    const where: Prisma.OrderWhereInput = {
      ...(status && { status }),
      ...(paymentStatus && { paymentStatus }),
      ...(customerId && { customerId }),
      ...(deliveryType && { deliveryType }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        // O enum do banco já está na ordem da produção; ordenar aqui vale para o conjunto inteiro,
        // antes do corte da página. Em cada status, o pedido mais recente no topo.
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        ...toSkipTake(query),
        include: { customer: { select: { id: true, name: true } } },
      }),
      this.prisma.order.count({ where }),
    ]);
    return buildPaginated(data, total, query);
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        items: { include: { customization: { include: { files: true } } } },
        payments: true,
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    return order;
  }

  // Acompanhamento público: apenas dados seguros (sem dados pessoais do cliente).
  async findByTrackingToken(token: string) {
    const order = await this.prisma.order.findUnique({
      where: { trackingToken: token },
      select: {
        number: true,
        status: true,
        paymentStatus: true,
        deliveryType: true,
        total: true,
        items: {
          select: {
            productName: true,
            variantName: true,
            quantity: true,
            unitPrice: true,
            totalPrice: true,
            // Só a miniatura da arte; a chave do arquivo não sai da API.
            customization: {
              select: {
                files: {
                  where: { type: 'PREVIEW' },
                  select: { storagePath: true },
                  take: 1,
                },
              },
            },
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          select: { fromStatus: true, toStatus: true, createdAt: true },
        },
      },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado.');
    const items = await Promise.all(
      (order.items ?? []).map(async ({ customization, ...item }) => ({
        ...item,
        previewUrl: await this.urlPreview(customization?.files[0]?.storagePath),
      })),
    );
    return { ...order, items };
  }

  /** URL temporária da miniatura. Sem arte (ou com o storage falhando), o pedido abre assim mesmo. */
  private async urlPreview(chave: string | undefined): Promise<string | null> {
    if (!chave) return null;
    try {
      return (await this.storage.gerarUrlPreview(chave)).url;
    } catch {
      return null;
    }
  }

  async create(dto: CreateOrderDto) {
    await this.conferirLojaAberta(dto.deliveryType);
    // O frete sai do banco (grupo do bairro), não do valor enviado pelo navegador.
    const { shippingFee, shippingZoneId } = await this.resolverFrete(dto);
    const total = this.calcularTotal(dto.subtotal, shippingFee);
    try {
      return await this.prisma.order.create({
        data: {
          ...dto,
          shippingFee,
          shippingZoneId,
          total,
          // Cria o primeiro registro do histórico junto com o pedido.
          statusHistory: { create: { toStatus: 'RECEBIDO' } },
        },
      });
    } catch (e) {
      this.tratarErroPrisma(e);
    }
  }

  /**
   * Avisa o cliente que o pedido foi recebido. O frontend chama ao terminar de gravar o pedido
   * (depois dos itens, para o e-mail listá-los). Idempotente: a dedupeKey impede e-mail duplicado.
   * Enquanto não há pagamento online, é este o aviso enviado ao validar o pedido.
   */
  async notifyReceived(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { customer: { select: { email: true } } },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado.');

    const dedupeKey = `recebido:${id}`;
    const notificacao = await this.prisma.notification.upsert({
      where: { dedupeKey },
      update: {},
      create: {
        orderId: id,
        type: 'PEDIDO_CONFIRMADO',
        recipient: order.customer.email,
        dedupeKey,
      },
    });
    // Não bloqueia a resposta nem a derruba se o envio falhar (o cron reenvia).
    void this.emails.dispatch(notificacao.id);
    return { notificationId: notificacao.id };
  }

  async update(id: string, dto: UpdateOrderDto) {
    const atual = await this.prisma.order.findUnique({ where: { id } });
    if (!atual) throw new NotFoundException('Pedido não encontrado.');

    // Valida endereço sobre o registro já mesclado.
    const mesclado = { ...atual, ...dto };
    if (mesclado.deliveryType === 'ENTREGA') {
      const faltando = camposEnderecoObrigatorios.filter((c) => !mesclado[c]);
      if (faltando.length) {
        throw new BadRequestException(
          `Endereço obrigatório para entrega. Campos faltando: ${faltando.join(', ')}.`,
        );
      }
    }

    // Recalcula o total se subtotal/frete mudaram e o total não foi informado.
    const data: Prisma.OrderUncheckedUpdateInput = { ...dto };
    if (
      dto.total === undefined &&
      (dto.subtotal !== undefined || dto.shippingFee !== undefined)
    ) {
      data.total = this.calcularTotal(
        dto.subtotal ?? atual.subtotal.toString(),
        dto.shippingFee ?? atual.shippingFee.toString(),
      );
    }

    try {
      return await this.prisma.order.update({ where: { id }, data });
    } catch (e) {
      this.tratarErroPrisma(e);
    }
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    let notificationId: string | undefined;
    let mudou = false;
    try {
      const order = await this.prisma.$transaction(async (tx) => {
        const atual = await tx.order.findUnique({
          where: { id },
          include: { customer: { select: { email: true } } },
        });
        if (!atual) throw new NotFoundException('Pedido não encontrado.');

        if (
          STATUS_EXIGEM_PAGAMENTO.includes(dto.status) &&
          atual.paymentStatus !== 'PAGO'
        ) {
          throw new BadRequestException(
            'Não é possível avançar o pedido sem o pagamento confirmado.',
          );
        }

        mudou = dto.status !== atual.status;
        const order = await tx.order.update({
          where: { id },
          data: { status: dto.status },
        });
        const historico = await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            fromStatus: atual.status,
            toStatus: dto.status,
            changedBy: dto.changedBy,
          },
        });
        // A notificação nasce na mesma transação da mudança: se o envio falhar, o cron reenvia.
        if (mudou && STATUS_COM_EMAIL.includes(dto.status)) {
          const notificacao = await tx.notification.create({
            data: {
              orderId: id,
              type: 'STATUS_ALTERADO',
              toStatus: dto.status,
              recipient: atual.customer.email,
              dedupeKey: `status:${historico.id}`,
            },
          });
          notificationId = notificacao?.id;
        }
        return order;
      });
      // Depois do commit; não bloqueia a resposta nem a derruba se o envio falhar.
      if (notificationId) void this.emails.dispatch(notificationId);
      // Os outros aparelhos com o painel aberto atualizam a fila.
      if (mudou) this.painel.emitir('fila', dto.origem);
      return order;
    } catch (e) {
      this.tratarErroPrisma(e);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.order.delete({ where: { id } });
    } catch (e) {
      this.tratarErroPrisma(e);
    }
  }

  /**
   * Frete e grupo de frete do pedido, calculados no servidor. Entrega: vem do grupo do bairro
   * (400 se o bairro não é atendido). Retirada: frete 0. Se a loja aceita ou não cada tipo
   * de entrega, quem confere é `conferirLojaAberta`.
   */
  async resolverFrete(dto: {
    deliveryType: 'RETIRADA' | 'ENTREGA';
    addressCity?: string | null;
    addressNeighborhood?: string | null;
  }): Promise<{ shippingFee: string; shippingZoneId: string | null }> {
    if (dto.deliveryType === 'RETIRADA') {
      return { shippingFee: '0', shippingZoneId: null };
    }
    const frete = await this.shipping.freteDe(
      dto.addressCity ?? '',
      dto.addressNeighborhood ?? '',
    );
    return { shippingFee: frete.valor, shippingZoneId: frete.zoneId };
  }

  calcularTotal(subtotal: string, shippingFee: string): string {
    return new Prisma.Decimal(subtotal).plus(shippingFee).toFixed(2);
  }

  // Converte erros conhecidos do Prisma em exceções HTTP.
  private tratarErroPrisma(e: unknown): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2025')
        throw new NotFoundException('Pedido não encontrado.');
      if (e.code === 'P2002')
        throw new ConflictException('Já existe um pedido com esses dados.');
      if (e.code === 'P2003') {
        throw new BadRequestException(
          'Referência inválida (cliente/zona de entrega inexistente) ou o pedido possui registros vinculados.',
        );
      }
    }
    throw e;
  }
}
