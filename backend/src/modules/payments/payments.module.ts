import { Module } from '@nestjs/common';
import { EmailsModule } from '../emails/emails.module.js';
import { PainelEventosModule } from '../painel-eventos/painel-eventos.module.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [EmailsModule, PainelEventosModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
