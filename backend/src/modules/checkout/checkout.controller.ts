import {
  Body,
  Controller,
  Post,
  StandardSchemaValidationPipe,
  UsePipes,
} from '@nestjs/common';
import { CheckoutService } from './checkout.service.js';
import { checkoutSchema, type CheckoutDto } from './checkout.schema.js';

/** Público: o cliente finaliza a compra sem login. Preço e frete são calculados no servidor. */
@Controller('checkout')
@UsePipes(new StandardSchemaValidationPipe())
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post()
  finalizar(@Body({ schema: checkoutSchema }) dto: CheckoutDto) {
    return this.checkout.finalizar(dto);
  }
}
