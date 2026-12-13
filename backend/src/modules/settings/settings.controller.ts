import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard.js';
import {
  updateSettingsSchema,
  type UpdateSettingsDto,
} from './settings.schema.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  /** Público: dados da loja que o site mostra (rodapé, retirada, pausa e regras de upload). */
  // Declarada ANTES de qualquer rota com parâmetro.
  @Get('public')
  publicas() {
    return this.service.obterPublicas();
  }

  @UseGuards(AuthGuard)
  @Get()
  obter() {
    return this.service.obter();
  }

  @UseGuards(AuthGuard)
  @Patch()
  atualizar(@Body({ schema: updateSettingsSchema }) dto: UpdateSettingsDto) {
    return this.service.atualizar(dto);
  }
}
