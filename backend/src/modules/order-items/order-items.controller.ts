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
import { OrderItemsService } from './order-items.service.js';
import {
  createOrderItemSchema,
  listOrderItemsQuerySchema,
  updateOrderItemSchema,
  type CreateOrderItemInput,
  type ListOrderItemsQuery,
  type UpdateOrderItemInput,
} from './order-items.schema.js';

@Controller('order-items')
export class OrderItemsController {
  constructor(private readonly service: OrderItemsService) {}

  @Get()
  findAll(
    @Query({ schema: listOrderItemsQuerySchema }) query: ListOrderItemsQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body({ schema: createOrderItemSchema }) dados: CreateOrderItemInput) {
    return this.service.create(dados);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateOrderItemSchema }) dados: UpdateOrderItemInput,
  ) {
    return this.service.update(id, dados);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
