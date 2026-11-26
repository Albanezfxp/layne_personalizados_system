import { describe, expect, it, vi } from 'vitest';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { PrismaService } from '../../database/prisma.service.js';
import type { EmailDispatcherService } from './email-dispatcher.service.js';
import { EmailRetryTask, JANELA_REENVIO_MS } from './email-retry.task.js';

describe('EmailRetryTask', () => {
  it('busca PENDENTE/FALHOU com tentativas sobrando e dentro da janela, e envia em ordem', async () => {
    const notification = modelMock();
    notification.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    const dispatcher = { dispatch: vi.fn().mockResolvedValue(undefined) };
    const task = new EmailRetryTask(
      { notification } as unknown as PrismaService,
      dispatcher as unknown as EmailDispatcherService,
    );

    const antes = Date.now();
    const n = await task.reenviarPendentes();

    expect(n).toBe(2);
    expect(dispatcher.dispatch.mock.calls).toEqual([['a'], ['b']]);
    const { where } = notification.findMany.mock.calls[0][0];
    expect(where.status).toEqual({ in: ['PENDENTE', 'FALHOU'] });
    expect(where.attempts).toEqual({ lt: 5 });
    const corte = where.createdAt.gt as Date;
    expect(corte.getTime()).toBeGreaterThanOrEqual(antes - JANELA_REENVIO_MS);
    expect(corte.getTime()).toBeLessThanOrEqual(Date.now() - JANELA_REENVIO_MS);
  });

  it('não faz nada quando não há pendentes', async () => {
    const notification = modelMock();
    notification.findMany.mockResolvedValue([]);
    const dispatcher = { dispatch: vi.fn() };
    const task = new EmailRetryTask(
      { notification } as unknown as PrismaService,
      dispatcher as unknown as EmailDispatcherService,
    );
    expect(await task.reenviarPendentes()).toBe(0);
    expect(dispatcher.dispatch).not.toHaveBeenCalled();
  });
});
