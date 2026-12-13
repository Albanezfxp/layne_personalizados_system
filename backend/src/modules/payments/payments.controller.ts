import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  StandardSchemaValidationPipe,
  UseGuards,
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
import { AuthGuard } from '../auth/auth.guard.js';
import { OwnerGuard } from '../auth/owner.guard.js';

@Controller('payments')
@UsePipes(new StandardSchemaValidationPipe())
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // A lista inteira soma o faturamento: só o proprietário.
  @UseGuards(AuthGuard, OwnerGuard)
  @Get()
  @Header('Cache-Control', 'no-store')
  findAll(
    @Query({ schema: listPaymentsQuerySchema }) query: ListPaymentsQuery,
  ) {
    return this.paymentsService.findAll(query);
  }

  @UseGuards(AuthGuard)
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

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updatePaymentSchema }) dto: UpdatePaymentDto,
  ) {
    return this.paymentsService.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.paymentsService.remove(id);
  }
}
