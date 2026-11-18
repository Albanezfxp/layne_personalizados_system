import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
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
import { ShippingZonesService } from './shipping-zones.service.js';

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

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createShippingZoneSchema }) dto: CreateShippingZoneDto,
  ) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateShippingZoneSchema }) dto: UpdateShippingZoneDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
