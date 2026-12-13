import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { MailError, Mailer } from '@nestjs/mail';
import { PrismaService } from '../../database/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { SettingsService } from '../settings/settings.service.js';
import { EmailsConfig } from './emails.config.js';
import { PedidoConfirmadoMail } from './mails/pedido-confirmado.mail.js';
import {
  StatusAlteradoMail,
  type StatusEmail,
} from './mails/status-alterado.mail.js';

export const MAX_TENTATIVAS = 5;
/** Intervalo mínimo entre tentativas da mesma notificação. */
export const INTERVALO_TENTATIVA_MS = 5 * 60 * 1000;

@Injectable()
export class EmailDispatcherService {
  private readonly logger = new Logger(EmailDispatcherService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mailer: Mailer,
    private readonly config: EmailsConfig,
    private readonly settings: SettingsService,
  ) {}

  /**
   * Envia uma notificação PENDENTE/FALHOU. Nunca lança: o resultado fica registrado
   * na própria Notification (ENVIADO ou FALHOU), para o cron tentar de novo.
   */
  async dispatch(id: string): Promise<void> {
    try {
      await this.enviar(id);
    } catch (e) {
      this.logger.error(
        `Falha inesperada ao enviar a notificação ${id}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /** Reenvio manual (painel): zera as tentativas e envia de novo. */
  async resend(id: string): Promise<void> {
    const { count } = await this.prisma.notification.updateMany({
      where: { id, status: { not: 'ENVIADO' } },
      data: { status: 'PENDENTE', attempts: 0, lastAttemptAt: null, error: null },
    });
    if (count === 0) {
      const existe = await this.prisma.notification.findUnique({ where: { id } });
      if (!existe) throw new NotFoundException('Notificação não encontrada.');
      return; // já enviada: nada a fazer
    }
    await this.dispatch(id);
  }

  private async enviar(id: string): Promise<void> {
    // Reserva a notificação: se outro envio já a pegou, count = 0 e saímos.
    const limite = new Date(Date.now() - INTERVALO_TENTATIVA_MS);
    const reserva = await this.prisma.notification.updateMany({
      where: {
        id,
        status: { in: ['PENDENTE', 'FALHOU'] },
        attempts: { lt: MAX_TENTATIVAS },
        OR: [{ lastAttemptAt: null }, { lastAttemptAt: { lt: limite } }],
      },
      data: { attempts: { increment: 1 }, lastAttemptAt: new Date() },
    });
    if (reserva.count === 0) return;

    const n = await this.prisma.notification.findUnique({
      where: { id },
      include: { order: { include: { customer: true, items: true } } },
    });
    if (!n) return;

    const { order } = n;
    const loja = await this.settings.obter();
    // O WhatsApp salvo no painel vale; sem ele, segue o do .env.
    const whatsappUrl = loja.whatsapp
      ? `https://wa.me/${loja.whatsapp}`
      : this.config.linkWhatsapp();
    const replyTo = loja.replyToEmail ? { replyTo: loja.replyToEmail } : {};
    const base = {
      numero: order.number,
      nomeCliente: order.customer.name,
      tipoEntrega: order.deliveryType,
      linkAcompanhamento: this.config.linkAcompanhamento(order.trackingToken),
      whatsappUrl,
      nomeLoja: loja.storeName,
    };

    try {
      let resultado;
      if (n.type === 'PEDIDO_CONFIRMADO') {
        resultado = await this.mailer.send(PedidoConfirmadoMail, {
          to: { name: order.customer.name, address: n.recipient },
          data: {
            ...base,
            total: order.total,
            itens: order.items,
            pagamentoConfirmado: order.paymentStatus === 'PAGO',
          },
          idempotencyKey: n.dedupeKey,
          ...replyTo,
          retry: false, // o retry é do cron
        });
      } else if (n.type === 'STATUS_ALTERADO' && n.toStatus) {
        resultado = await this.mailer.send(StatusAlteradoMail, {
          to: { name: order.customer.name, address: n.recipient },
          data: {
            ...base,
            status: n.toStatus as StatusEmail,
            retirada: {
              endereco: loja.pickupAddress,
              horario: loja.pickupHours,
            },
          },
          idempotencyKey: n.dedupeKey,
          ...replyTo,
          retry: false,
        });
      } else {
        await this.falharDeVez(id, `Tipo de notificação sem e-mail: ${n.type}.`);
        return;
      }
      await this.notifications.markSent(id, resultado.providerMessageId);
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : String(e);
      await this.notifications.markFailed(id, mensagem);
      // Erro permanente (ex.: endereço inválido): não adianta tentar de novo.
      if (e instanceof MailError && e.permanent) {
        await this.prisma.notification.update({
          where: { id },
          data: { attempts: MAX_TENTATIVAS },
        });
      }
      this.logger.warn(`E-mail da notificação ${id} falhou: ${mensagem}`);
    }
  }

  private async falharDeVez(id: string, mensagem: string) {
    await this.notifications.markFailed(id, mensagem);
    await this.prisma.notification.update({
      where: { id },
      data: { attempts: MAX_TENTATIVAS },
    });
  }
}
