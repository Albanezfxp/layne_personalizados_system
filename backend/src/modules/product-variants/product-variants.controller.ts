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
import { ProductVariantsService } from './product-variants.service.js';
import {
  adjustStockSchema,
  createProductVariantSchema,
  idParamSchema,
  listProductVariantsQuerySchema,
  updateProductVariantSchema,
  type AdjustStockDto,
  type CreateProductVariantDto,
  type ListProductVariantsQuery,
  type UpdateProductVariantDto,
} from './product-variants.schema.js';

// Pipe local ao controller: valida apenas parâmetros que declaram schema
@UsePipes(new StandardSchemaValidationPipe())
@Controller('product-variants')
export class ProductVariantsController {
  constructor(private readonly service: ProductVariantsService) {}

  @Get()
  findAll(
    @Query({ schema: listProductVariantsQuerySchema })
    query: ListProductVariantsQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createProductVariantSchema }) body: CreateProductVariantDto,
  ) {
    return this.service.create(body);
  }

  @Patch(':id/stock')
  adjustStock(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: adjustStockSchema }) body: AdjustStockDto,
  ) {
    return this.service.adjustStock(id, body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateProductVariantSchema }) body: UpdateProductVariantDto,
  ) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
