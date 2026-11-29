import { Module } from '@nestjs/common';
import { PainelEventosModule } from '../painel-eventos/painel-eventos.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { DashboardController } from './dashboard.controller.js';
import { DashboardService } from './dashboard.service.js';

@Module({
  imports: [StorageModule, PainelEventosModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
