import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import {
  createOrderSchema,
  listOrdersQuerySchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  type CreateOrderDto,
  type ListOrdersQuery,
  type UpdateOrderDto,
  type UpdateOrderStatusDto,
} from './orders.schema.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  findAll(@Query({ schema: listOrdersQuerySchema }) query: ListOrdersQuery) {
    return this.ordersService.findAll(query);
  }

  // Declarada antes de ':id' para não ser capturada por ele.
  @Get('tracking/:token')
  findByTracking(@Param('token') token: string) {
    return this.ordersService.findByTrackingToken(token);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createOrderSchema }) dto: CreateOrderDto) {
    return this.ordersService.create(dto);
  }

  @Post(':id/notify-received')
  @HttpCode(200)
  notifyReceived(@Param('id') id: string) {
    return this.ordersService.notifyReceived(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body({ schema: updateOrderStatusSchema }) dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateOrderSchema }) dto: UpdateOrderDto,
  ) {
    return this.ordersService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ordersService.remove(id);
  }
}
