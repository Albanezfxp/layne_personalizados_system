import { Module } from '@nestjs/common';
import { EmailsModule } from '../emails/emails.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutService } from './checkout.service.js';
import { PrecificacaoService } from './precificacao.service.js';

@Module({
  imports: [OrdersModule, StorageModule, EmailsModule],
  controllers: [CheckoutController],
  providers: [PrecificacaoService, CheckoutService],
  exports: [PrecificacaoService],
})
export class CheckoutModule {}
