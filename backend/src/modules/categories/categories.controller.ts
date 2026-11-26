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
  StandardSchemaValidationPipe,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { CategoriesService } from './categories.service.js';
import {
  categoryIdSchema,
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from './categories.schema.js';
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from './categories.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';

@Controller('categories')
@UsePipes(new StandardSchemaValidationPipe())
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  findAll(
    @Query({ schema: listCategoriesQuerySchema }) query: ListCategoriesQuery,
  ) {
    return this.categoriesService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: categoryIdSchema }) id: string) {
    return this.categoriesService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(@Body({ schema: createCategorySchema }) body: CreateCategoryInput) {
    return this.categoriesService.create(body);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id', { schema: categoryIdSchema }) id: string,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryInput,
  ) {
    return this.categoriesService.update(id, body);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', { schema: categoryIdSchema }) id: string) {
    return this.categoriesService.remove(id);
  }
}
