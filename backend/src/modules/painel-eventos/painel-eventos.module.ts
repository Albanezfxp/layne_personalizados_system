import { Module } from '@nestjs/common';
import { PainelEventosService } from './painel-eventos.service.js';

@Module({
  providers: [PainelEventosService],
  exports: [PainelEventosService],
})
export class PainelEventosModule {}
