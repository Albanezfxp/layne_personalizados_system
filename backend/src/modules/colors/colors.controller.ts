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
import { ColorsService } from './colors.service.js';
import {
  colorIdSchema,
  createColorSchema,
  listColorsQuerySchema,
  updateColorSchema,
} from './colors.schema.js';
import type {
  CreateColorInput,
  ListColorsQuery,
  UpdateColorInput,
} from './colors.schema.js';
import { AuthGuard } from '../auth/auth.guard.js';

@Controller('colors')
@UsePipes(new StandardSchemaValidationPipe())
export class ColorsController {
  constructor(private readonly colorsService: ColorsService) {}

  @Get()
  findAll(@Query({ schema: listColorsQuerySchema }) query: ListColorsQuery) {
    return this.colorsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: colorIdSchema }) id: string) {
    return this.colorsService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(@Body({ schema: createColorSchema }) body: CreateColorInput) {
    return this.colorsService.create(body);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id', { schema: colorIdSchema }) id: string,
    @Body({ schema: updateColorSchema }) body: UpdateColorInput,
  ) {
    return this.colorsService.update(id, body);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  @HttpCode(200)
  remove(@Param('id', { schema: colorIdSchema }) id: string) {
    return this.colorsService.remove(id);
  }
}
