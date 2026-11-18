import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  StandardSchemaValidationPipe,
  UsePipes,
} from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import {
  createPaymentSchema,
  listPaymentsQuerySchema,
  updatePaymentSchema,
  type CreatePaymentDto,
  type ListPaymentsQuery,
  type UpdatePaymentDto,
} from './payments.schema.js';

@Controller('payments')
@UsePipes(new StandardSchemaValidationPipe())
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  findAll(
    @Query({ schema: listPaymentsQuerySchema }) query: ListPaymentsQuery,
  ) {
    return this.paymentsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createPaymentSchema }) dto: CreatePaymentDto) {
    return this.paymentsService.create(dto);
  }

  // Rota específica antes de ':id'
  @Patch(':id/mark-paid')
  markAsPaid(@Param('id') id: string) {
    return this.paymentsService.markAsPaid(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updatePaymentSchema }) dto: UpdatePaymentDto,
  ) {
    return this.paymentsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.paymentsService.remove(id);
  }
}
