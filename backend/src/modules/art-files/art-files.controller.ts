import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ArtFilesService } from './art-files.service.js';
import {
  createArtFileSchema,
  createFromRascunhoSchema,
  type CreateFromRascunhoDto,
  idParamSchema,
  listArtFilesQuerySchema,
  updateArtFileSchema,
  type CreateArtFileDto,
  type ListArtFilesQuery,
  type UpdateArtFileDto,
} from './art-files.schema.js';

@Controller('art-files')
export class ArtFilesController {
  constructor(private readonly artFilesService: ArtFilesService) {}

  @Get()
  findAll(
    @Query({ schema: listArtFilesQuerySchema }) query: ListArtFilesQuery,
  ) {
    return this.artFilesService.findAll(query);
  }

  @Post('from-rascunho')
  createFromRascunho(
    @Body({ schema: createFromRascunhoSchema }) dto: CreateFromRascunhoDto,
  ) {
    return this.artFilesService.createFromRascunho(dto);
  }

  // TODO(auth): restringir a admin quando existir guard.
  @Get(':id/download')
  download(@Param('id', { schema: idParamSchema }) id: string) {
    return this.artFilesService.urlDownload(id);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.artFilesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createArtFileSchema }) dto: CreateArtFileDto) {
    return this.artFilesService.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateArtFileSchema }) dto: UpdateArtFileDto,
  ) {
    return this.artFilesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', { schema: idParamSchema }) id: string) {
    await this.artFilesService.remove(id);
  }
}
