import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  createShippingZoneSchema,
  listShippingZonesQuerySchema,
  quoteQuerySchema,
  updateShippingZoneSchema,
  type CreateShippingZoneDto,
  type ListShippingZonesQuery,
  type QuoteQuery,
  type UpdateShippingZoneDto,
} from './shipping-zones.schema.js';
import { AREA_ENTREGA } from './area-entrega.js';
import { ShippingZonesService } from './shipping-zones.service.js';
import { AuthGuard } from '../auth/auth.guard.js';

@Controller('shipping-zones')
export class ShippingZonesController {
  constructor(private readonly service: ShippingZonesService) {}

  @Get()
  findAll(
    @Query({ schema: listShippingZonesQuerySchema })
    query: ListShippingZonesQuery,
  ) {
    return this.service.findAll(query);
  }

  // Declarada ANTES de ':id' para não ser capturada como id.
  @Get('quote')
  quote(@Query({ schema: quoteQuerySchema }) query: QuoteQuery) {
    return this.service.quote(query);
  }

  /** Público: bairros atendidos e o frete de cada um (usado no checkout). */
  @Get('area-entrega')
  areaEntrega() {
    return AREA_ENTREGA;
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(
    @Body({ schema: createShippingZoneSchema }) dto: CreateShippingZoneDto,
  ) {
    return this.service.create(dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateShippingZoneSchema }) dto: UpdateShippingZoneDto,
  ) {
    return this.service.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
