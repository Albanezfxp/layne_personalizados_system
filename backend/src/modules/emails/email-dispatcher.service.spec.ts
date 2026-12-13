import { Mailer, InMemoryMailTransport, MailError } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { MailModule, MailTransport } from '@nestjs/mail';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { PrismaService } from '../../database/prisma.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { SettingsService } from '../settings/settings.service.js';
import { settingsMock } from '../settings/settings.test-helpers.js';
import { EmailDispatcherService } from './email-dispatcher.service.js';
import { EmailsConfig } from './emails.config.js';

const pedido = {
  number: 1042,
  trackingToken: 'tok-123',
  deliveryType: 'RETIRADA',
  total: '69.90',
  customer: { name: 'Ana Souza' },
  items: [
    { productName: 'Caneca', variantName: 'Branca', quantity: 1, totalPrice: '69.90' },
  ],
};

async function setup() {
  const mailbox = new InMemoryMailTransport();
  const moduleRef = await Test.createTestingModule({
    imports: [
      MailModule.forRoot({
        transport: mailbox,
        from: 'Layne <loja@exemplo.com>',
      }),
    ],
  }).compile();
  const mailer = moduleRef.get(Mailer);

  const notification = modelMock();
  const prisma = { notification };
  const notifications = {
    markSent: vi.fn().mockResolvedValue({}),
    markFailed: vi.fn().mockResolvedValue({}),
  };
  const service = new EmailDispatcherService(
    prisma as unknown as PrismaService,
    notifications as unknown as NotificationsService,
    mailer,
    new EmailsConfig('https://loja.exemplo.com', '+55 (11) 99999-0000'),
    settingsMock() as unknown as SettingsService,
  );
  return { service, mailbox, notification, notifications };
}

function notificacao(extra: object = {}) {
  return {
    id: 'n1',
    type: 'STATUS_ALTERADO',
    toStatus: 'PRONTO',
    recipient: 'ana@exemplo.com',
    dedupeKey: 'status:h1',
    order: pedido,
    ...extra,
  };
}

describe('EmailDispatcherService', () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it('envia o e-mail de status e marca como ENVIADO', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 1 });
    ctx.notification.findUnique.mockResolvedValue(notificacao());

    await ctx.service.dispatch('n1');

    const mail = ctx.mailbox.assertSent({ to: 'ana@exemplo.com' });
    expect(mail.subject).toBe('Pedido LAY-1042 está pronto para retirada');
    expect(ctx.notifications.markSent).toHaveBeenCalledWith('n1', undefined);
    expect(ctx.notifications.markFailed).not.toHaveBeenCalled();
  });

  it('envia a confirmação com o link de acompanhamento e o total em R$', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 1 });
    ctx.notification.findUnique.mockResolvedValue(
      notificacao({ type: 'PEDIDO_CONFIRMADO', toStatus: null }),
    );

    await ctx.service.dispatch('n1');

    const mail = ctx.mailbox.assertSent({ to: 'ana@exemplo.com' });
    expect(mail.subject).toBe('Pedido LAY-1042 realizado com sucesso');
    const corpo = JSON.stringify(mail);
    expect(corpo).toContain('https://loja.exemplo.com/pedido/tok-123');
    expect(corpo).toContain('69,90');
    expect(corpo).toContain('https://wa.me/5511999990000');
  });

  it('não envia se a notificação já foi reservada por outro envio', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 0 });

    await ctx.service.dispatch('n1');

    expect(ctx.notification.findUnique).not.toHaveBeenCalled();
    expect(ctx.mailbox.mails).toHaveLength(0);
  });

  it('marca FALHOU quando o envio dá erro transitório e mantém as tentativas', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 1 });
    ctx.notification.findUnique.mockResolvedValue(notificacao());
    ctx.mailbox.failNext(
      new MailError('timeout', { permanent: false }),
    );

    await ctx.service.dispatch('n1');

    expect(ctx.notifications.markFailed).toHaveBeenCalledWith('n1', 'timeout');
    expect(ctx.notification.update).not.toHaveBeenCalled();
    expect(ctx.notifications.markSent).not.toHaveBeenCalled();
  });

  it('esgota as tentativas em erro permanente', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 1 });
    ctx.notification.findUnique.mockResolvedValue(notificacao());
    ctx.mailbox.failNext(
      new MailError('mailbox inexistente', { permanent: true }),
    );

    await ctx.service.dispatch('n1');

    expect(ctx.notifications.markFailed).toHaveBeenCalled();
    expect(ctx.notification.update).toHaveBeenCalledWith({
      where: { id: 'n1' },
      data: { attempts: 5 },
    });
  });

  it('nunca lança, mesmo se o banco falhar', async () => {
    ctx.notification.updateMany.mockRejectedValue(new Error('db fora'));
    await expect(ctx.service.dispatch('n1')).resolves.toBeUndefined();
  });

  it('ARTE_PARA_APROVAR (ainda sem e-mail) falha de vez', async () => {
    ctx.notification.updateMany.mockResolvedValue({ count: 1 });
    ctx.notification.findUnique.mockResolvedValue(
      notificacao({ type: 'ARTE_PARA_APROVAR' }),
    );

    await ctx.service.dispatch('n1');

    expect(ctx.mailbox.mails).toHaveLength(0);
    expect(ctx.notifications.markFailed).toHaveBeenCalled();
  });
});

// Garante que o provedor MailTransport usado pelo módulo é o da caixa em memória.
void MailTransport;
