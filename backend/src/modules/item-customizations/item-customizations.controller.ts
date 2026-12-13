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
  createItemCustomizationSchema,
  idParamSchema,
  listItemCustomizationsQuerySchema,
  updateItemCustomizationSchema,
  type CreateItemCustomizationDto,
  type ListItemCustomizationsQuery,
  type UpdateItemCustomizationDto,
} from './item-customizations.schema.js';
import { ItemCustomizationsService } from './item-customizations.service.js';
import { AuthGuard } from '../auth/auth.guard.js';

@Controller('item-customizations')
export class ItemCustomizationsController {
  constructor(private readonly service: ItemCustomizationsService) {}

  @UseGuards(AuthGuard)
  @Get()
  findAll(
    @Query({ schema: listItemCustomizationsQuerySchema })
    query: ListItemCustomizationsQuery,
  ) {
    return this.service.findAll(query);
  }

  // Declarada antes de ':id' para não ser capturada por ela.
  @UseGuards(AuthGuard)
  @Get('by-order-item/:orderItemId')
  findByOrderItem(
    @Param('orderItemId', { schema: idParamSchema }) orderItemId: string,
  ) {
    return this.service.findByOrderItem(orderItemId);
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(
    @Body({ schema: createItemCustomizationSchema })
    dto: CreateItemCustomizationDto,
  ) {
    return this.service.create(dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateItemCustomizationSchema })
    dto: UpdateItemCustomizationDto,
  ) {
    return this.service.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
