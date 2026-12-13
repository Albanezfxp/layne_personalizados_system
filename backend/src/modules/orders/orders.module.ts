import { Module } from '@nestjs/common';
import { EmailsModule } from '../emails/emails.module.js';
import { PainelEventosModule } from '../painel-eventos/painel-eventos.module.js';
import { SettingsModule } from '../settings/settings.module.js';
import { ShippingZonesModule } from '../shipping-zones/shipping-zones.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';

@Module({
  imports: [
    EmailsModule,
    StorageModule,
    PainelEventosModule,
    SettingsModule,
    ShippingZonesModule,
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
