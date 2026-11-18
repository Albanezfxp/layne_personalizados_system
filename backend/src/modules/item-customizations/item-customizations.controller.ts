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
  createItemCustomizationSchema,
  idParamSchema,
  listItemCustomizationsQuerySchema,
  updateItemCustomizationSchema,
  type CreateItemCustomizationDto,
  type ListItemCustomizationsQuery,
  type UpdateItemCustomizationDto,
} from './item-customizations.schema.js';
import { ItemCustomizationsService } from './item-customizations.service.js';

@Controller('item-customizations')
export class ItemCustomizationsController {
  constructor(private readonly service: ItemCustomizationsService) {}

  @Get()
  findAll(
    @Query({ schema: listItemCustomizationsQuerySchema })
    query: ListItemCustomizationsQuery,
  ) {
    return this.service.findAll(query);
  }

  // Declarada antes de ':id' para não ser capturada por ela.
  @Get('by-order-item/:orderItemId')
  findByOrderItem(
    @Param('orderItemId', { schema: idParamSchema }) orderItemId: string,
  ) {
    return this.service.findByOrderItem(orderItemId);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createItemCustomizationSchema })
    dto: CreateItemCustomizationDto,
  ) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateItemCustomizationSchema })
    dto: UpdateItemCustomizationDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
