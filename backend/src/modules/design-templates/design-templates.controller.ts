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
import { DesignTemplatesService } from './design-templates.service.js';
import {
  createDesignTemplateSchema,
  listDesignTemplatesQuerySchema,
  updateDesignTemplateSchema,
  type CreateDesignTemplateDto,
  type ListDesignTemplatesQuery,
  type UpdateDesignTemplateDto,
} from './design-templates.schema.js';

@Controller('design-templates')
@UsePipes(new StandardSchemaValidationPipe()) // valida apenas parâmetros com schema
export class DesignTemplatesController {
  constructor(private readonly service: DesignTemplatesService) {}

  @Get()
  findAll(
    @Query({ schema: listDesignTemplatesQuerySchema })
    query: ListDesignTemplatesQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(
    @Body({ schema: createDesignTemplateSchema }) dto: CreateDesignTemplateDto,
  ) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updateDesignTemplateSchema }) dto: UpdateDesignTemplateDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
