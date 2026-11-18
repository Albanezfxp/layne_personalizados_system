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
import {
  createCustomerSchema,
  customerIdSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from './customers.schema.js';
import type {
  CreateCustomerInput,
  ListCustomersQuery,
  UpdateCustomerInput,
} from './customers.schema.js';
import { CustomersService } from './customers.service.js';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  findAll(
    @Query({ schema: listCustomersQuerySchema }) query: ListCustomersQuery,
  ) {
    return this.customers.findAll(query);
  }

  // Declarada antes de ':id' para não ser capturada pela rota dinâmica
  @Post('upsert')
  @HttpCode(200)
  upsert(@Body({ schema: createCustomerSchema }) body: CreateCustomerInput) {
    return this.customers.upsertByEmail(body);
  }

  @Get(':id')
  findOne(@Param('id', { schema: customerIdSchema }) id: string) {
    return this.customers.findOne(id);
  }

  @Post()
  create(@Body({ schema: createCustomerSchema }) body: CreateCustomerInput) {
    return this.customers.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: customerIdSchema }) id: string,
    @Body({ schema: updateCustomerSchema }) body: UpdateCustomerInput,
  ) {
    return this.customers.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', { schema: customerIdSchema }) id: string) {
    return this.customers.remove(id);
  }
}
