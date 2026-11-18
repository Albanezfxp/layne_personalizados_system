import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ImportJobsService } from './import-jobs.service.js';
import {
  createImportJobSchema,
  importJobIdSchema,
  listImportJobsQuerySchema,
  updateImportJobSchema,
  type CreateImportJobDto,
  type ListImportJobsQuery,
  type UpdateImportJobDto,
} from './import-jobs.schema.js';

@Controller('import-jobs')
export class ImportJobsController {
  constructor(private readonly service: ImportJobsService) {}

  @Get()
  findAll(
    @Query({ schema: listImportJobsQuerySchema }) query: ListImportJobsQuery,
  ) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', { schema: importJobIdSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body({ schema: createImportJobSchema }) dto: CreateImportJobDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: importJobIdSchema }) id: string,
    @Body({ schema: updateImportJobSchema }) dto: UpdateImportJobDto,
  ) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', { schema: importJobIdSchema }) id: string) {
    return this.service.remove(id);
  }
}
