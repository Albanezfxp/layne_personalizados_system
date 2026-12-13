import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  createNeighborhoodSchema,
  createShippingZoneSchema,
  moveNeighborhoodsSchema,
  setNeighborhoodsActiveSchema,
  updateNeighborhoodSchema,
  updateShippingZoneSchema,
  type CreateNeighborhoodDto,
  type CreateShippingZoneDto,
  type MoveNeighborhoodsDto,
  type SetNeighborhoodsActiveDto,
  type UpdateNeighborhoodDto,
  type UpdateShippingZoneDto,
} from './shipping-zones.schema.js';
import { ShippingZonesService } from './shipping-zones.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { OwnerService } from '../auth/owner.service.js';

// Rotas fixas antes das com ':id' para não serem capturadas como id.
@Controller('shipping-zones')
export class ShippingZonesController {
  constructor(
    private readonly service: ShippingZonesService,
    private readonly owner: OwnerService,
  ) {}

  /** Público: bairros atendidos, frete e prazo de cada um (usado no checkout). */
  @Get('area-entrega')
  areaEntrega() {
    return this.service.areaEntrega();
  }

  @UseGuards(AuthGuard)
  @Get('painel')
  @Header('Cache-Control', 'no-store')
  async painel(@Req() req: Request) {
    const painel = await this.service.painel();
    if (await this.owner.autorizado(req)) return painel;
    // O total arrecadado é do proprietário; o valor de cada frete continua.
    return {
      ...painel,
      resumo: { ...painel.resumo, freteArrecadado: null },
    };
  }

  @UseGuards(AuthGuard)
  @Post()
  create(
    @Body({ schema: createShippingZoneSchema }) dto: CreateShippingZoneDto,
  ) {
    return this.service.criarGrupo(dto);
  }

  @UseGuards(AuthGuard)
  @Post('bairros')
  criarBairro(
    @Body({ schema: createNeighborhoodSchema }) dto: CreateNeighborhoodDto,
  ) {
    return this.service.criarBairro(dto);
  }

  @UseGuards(AuthGuard)
  @Patch('bairros/mover')
  moverBairros(
    @Body({ schema: moveNeighborhoodsSchema }) dto: MoveNeighborhoodsDto,
  ) {
    return this.service.moverBairros(dto);
  }

  @UseGuards(AuthGuard)
  @Patch('bairros/situacao')
  situacaoBairros(
    @Body({ schema: setNeighborhoodsActiveSchema })
    dto: SetNeighborhoodsActiveDto,
  ) {
    return this.service.definirSituacaoBairros(dto);
  }

  @UseGuards(AuthGuard)
  @Patch('bairros/:id')
  atualizarBairro(
    @Param('id') id: string,
    @Body({ schema: updateNeighborhoodSchema }) dto: UpdateNeighborhoodDto,
  ) {
    return this.service.atualizarBairro(id, dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateShippingZoneSchema }) dto: UpdateShippingZoneDto,
  ) {
    return this.service.atualizarGrupo(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id') id: string) {
    return this.service.removerGrupo(id);
  }
}
