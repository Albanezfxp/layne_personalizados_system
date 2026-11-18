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
import { ProductImagesService } from './product-images.service.js';
import {
  createProductImageSchema,
  listProductImagesQuerySchema,
  updateProductImageSchema,
  type CreateProductImageDto,
  type ListProductImagesQuery,
  type UpdateProductImageDto,
} from './product-images.schema.js';

@Controller('product-images')
@UsePipes(new StandardSchemaValidationPipe())
export class ProductImagesController {
  constructor(private readonly service: ProductImagesService) {}

  @Get()
  findAll(
    @Query({ schema: listProductImagesQuerySchema })
    query: ListProductImagesQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createProductImageSchema }) dto: CreateProductImageDto,
  ) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateProductImageSchema }) dto: UpdateProductImageDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
