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
  UseGuards,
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
import { AuthGuard } from '../auth/auth.guard.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(AuthGuard)
  @Get()
  findAll(@Query({ schema: listOrdersQuerySchema }) query: ListOrdersQuery) {
    return this.ordersService.findAll(query);
  }

  // Declarada antes de ':id' para não ser capturada por ele.
  @Get('tracking/:token')
  findByTracking(@Param('token') token: string) {
    return this.ordersService.findByTrackingToken(token);
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(@Body({ schema: createOrderSchema }) dto: CreateOrderDto) {
    return this.ordersService.create(dto);
  }

  @UseGuards(AuthGuard)
  @Post(':id/notify-received')
  @HttpCode(200)
  notifyReceived(@Param('id') id: string) {
    return this.ordersService.notifyReceived(id);
  }

  @UseGuards(AuthGuard)
  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body({ schema: updateOrderStatusSchema }) dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateOrderSchema }) dto: UpdateOrderDto,
  ) {
    return this.ordersService.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.ordersService.remove(id);
  }
}
