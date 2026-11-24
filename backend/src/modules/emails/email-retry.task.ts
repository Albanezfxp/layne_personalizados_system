import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../database/prisma.service.js';
import {
  EmailDispatcherService,
  INTERVALO_TENTATIVA_MS,
  MAX_TENTATIVAS,
} from './email-dispatcher.service.js';

/** Notificações mais antigas que isso deixam de ser reenviadas. */
export const JANELA_REENVIO_MS = 48 * 60 * 60 * 1000;

@Injectable()
export class EmailRetryTask {
  private readonly logger = new Logger(EmailRetryTask.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dispatcher: EmailDispatcherService,
  ) {}

  @Cron('*/5 * * * *')
  async reenviarPendentes(): Promise<number> {
    const agora = Date.now();
    const pendentes = await this.prisma.notification.findMany({
      where: {
        status: { in: ['PENDENTE', 'FALHOU'] },
        attempts: { lt: MAX_TENTATIVAS },
        createdAt: { gt: new Date(agora - JANELA_REENVIO_MS) },
        OR: [
          { lastAttemptAt: null },
          { lastAttemptAt: { lt: new Date(agora - INTERVALO_TENTATIVA_MS) } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true },
    });
    for (const { id } of pendentes) await this.dispatcher.dispatch(id);
    if (pendentes.length) {
      this.logger.log(`Reenvio: ${pendentes.length} notificação(ões) processada(s).`);
    }
    return pendentes.length;
  }
}
