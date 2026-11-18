import { Module } from '@nestjs/common';
import { OrderStatusHistoryController } from './order-status-history.controller.js';
import { OrderStatusHistoryService } from './order-status-history.service.js';

@Module({
  controllers: [OrderStatusHistoryController],
  providers: [OrderStatusHistoryService],
  exports: [OrderStatusHistoryService],
})
export class OrderStatusHistoryModule {}
