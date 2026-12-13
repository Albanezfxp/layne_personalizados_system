import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { EmailDispatcherService } from '../emails/email-dispatcher.service.js';
import { OrdersService } from '../orders/orders.service.js';
import {
  CHAVE_RASCUNHO_VALIDA,
  StorageService,
} from '../storage/storage.service.js';
import type { CheckoutDto } from './checkout.schema.js';
import { PrecificacaoService } from './precificacao.service.js';

interface ArtePendente {
  customizationId: string;
  type: 'ORIGINAL' | 'PREVIEW' | 'FINAL_HD';
  chaveRascunho: string;
  width?: number | null;
  height?: number | null;
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly precificacao: PrecificacaoService,
    private readonly orders: OrdersService,
    private readonly storage: StorageService,
    private readonly emails: EmailDispatcherService,
  ) {}

  async finalizar(dto: CheckoutDto) {
    // Nada é gravado se uma chave de rascunho estiver malformada.
    for (const item of dto.itens) {
      for (const arte of item.personalizacao?.artes ?? []) {
        if (!CHAVE_RASCUNHO_VALIDA.test(arte.chaveRascunho)) {
          throw new BadRequestException('Chave de rascunho inválida.');
        }
      }
    }

    // Preço e estoque vêm do banco (só leitura, fora da transação).
    const { itens, subtotal } = await this.precificacao.calcular(
      dto.itens.map((i) => ({
        produto: i.produto,
        cor: i.cor,
        opcao: i.opcao,
        quantidade: i.quantidade,
      })),
    );
    const { shippingFee, shippingZoneId } = await this.orders.resolverFrete(
      dto.entrega,
    );
    const total = this.orders.calcularTotal(subtotal, shippingFee);

    const artes: ArtePendente[] = [];
    let notificationId = '';
    const order = await this.prisma.$transaction(async (tx) => {
      const { name, email, whatsapp } = dto.cliente;
      const cliente = await tx.customer.upsert({
        where: { email },
        create: { name, email, whatsapp },
        update: { name, whatsapp },
      });

      const criado = await tx.order.create({
        data: {
          customerId: cliente.id,
          ...dto.entrega,
          subtotal,
          shippingFee,
          shippingZoneId,
          total,
          statusHistory: { create: { toStatus: 'RECEBIDO' } },
        },
      });

      for (const [i, item] of dto.itens.entries()) {
        const preco = itens[i];
        const orderItem = await tx.orderItem.create({
          data: {
            orderId: criado.id,
            variantId: preco.variantId,
            productName: preco.productName,
            variantName: preco.variantName,
            unitPrice: preco.unitPrice,
            quantity: item.quantidade,
            totalPrice: preco.totalPrice,
          },
        });
        const p = item.personalizacao;
        if (!p) continue;
        const customization = await tx.itemCustomization.create({
          data: {
            orderItemId: orderItem.id,
            mode: p.mode,
            text: p.text,
            notes: p.notes,
            ...(p.designJson !== undefined && {
              designJson:
                p.designJson === null
                  ? Prisma.DbNull
                  : (p.designJson as Prisma.InputJsonValue),
            }),
          },
        });
        for (const arte of p.artes) {
          artes.push({ customizationId: customization.id, ...arte });
        }
      }

      const dedupeKey = `recebido:${criado.id}`;
      const notificacao = await tx.notification.upsert({
        where: { dedupeKey },
        update: {},
        create: {
          orderId: criado.id,
          type: 'PEDIDO_CONFIRMADO',
          recipient: cliente.email,
          dedupeKey,
        },
      });
      notificationId = notificacao.id;
      return criado;
    });

    // Depois do commit: promover apaga o rascunho (irreversível), por isso fica fora da transação.
    await this.promoverArtes(order.id, artes);

    // Não bloqueia a resposta nem a derruba se o envio falhar (o cron reenvia).
    void this.emails.dispatch(notificationId);

    return {
      id: order.id,
      number: order.number,
      trackingToken: order.trackingToken,
      total: order.total.toString(),
    };
  }

  private async promoverArtes(orderId: string, artes: ArtePendente[]) {
    const promovidas: string[] = [];
    try {
      for (const arte of artes) {
        const objeto = await this.storage.promoverRascunho(
          arte.chaveRascunho,
          orderId,
        );
        promovidas.push(objeto.chave);
        await this.prisma.artFile.create({
          data: {
            customizationId: arte.customizationId,
            type: arte.type,
            storagePath: objeto.chave,
            mimeType: objeto.contentType,
            sizeBytes: objeto.tamanho,
            width: arte.width ?? null,
            height: arte.height ?? null,
          },
        });
      }
    } catch (e) {
      // Desfaz o pedido (onDelete Cascade limpa itens, personalizações e artes) e as cópias já feitas.
      // Os rascunhos já promovidos foram apagados e não voltam: o cliente refaz a arte.
      await this.prisma.order.delete({ where: { id: orderId } }).catch(() => undefined);
      await Promise.all(
        promovidas.map((chave) =>
          this.storage.remover(chave).catch(() => undefined),
        ),
      );
      throw e;
    }
  }
}
