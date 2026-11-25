import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OrderStatusHistoryService } from './order-status-history.service.js';
import {
  createOrderStatusHistorySchema,
  listOrderStatusHistoryQuerySchema,
  type CreateOrderStatusHistoryDto,
  type ListOrderStatusHistoryQuery,
} from './order-status-history.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';

@UseGuards(AuthGuard)
@Controller('order-status-history')
export class OrderStatusHistoryController {
  constructor(private readonly service: OrderStatusHistoryService) {}

  @Get()
  findAll(
    @Query({ schema: listOrderStatusHistoryQuerySchema })
    query: ListOrderStatusHistoryQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createOrderStatusHistorySchema })
    dto: CreateOrderStatusHistoryDto,
  ) {
    return this.service.create(dto);
  }
}
