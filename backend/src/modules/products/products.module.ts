import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { ProdutosPainelService } from './produtos-painel.service.js';

@Module({
  controllers: [ProductsController],
  providers: [ProductsService, ProdutosPainelService],
  exports: [ProductsService],
})
export class ProductsModule {}
