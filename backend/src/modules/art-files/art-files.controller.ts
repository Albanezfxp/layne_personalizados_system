import { AuthGuard } from '../auth/auth.guard.js';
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
  UseGuards,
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

  @UseGuards(AuthGuard)
  @Get()
  findAll(
    @Query({ schema: listArtFilesQuerySchema }) query: ListArtFilesQuery,
  ) {
    return this.artFilesService.findAll(query);
  }

  @UseGuards(AuthGuard)
  @Post('from-rascunho')
  createFromRascunho(
    @Body({ schema: createFromRascunhoSchema }) dto: CreateFromRascunhoDto,
  ) {
    return this.artFilesService.createFromRascunho(dto);
  }

  @UseGuards(AuthGuard)
  @Get(':id/download')
  download(@Param('id', { schema: idParamSchema }) id: string) {
    return this.artFilesService.urlDownload(id);
  }

  @UseGuards(AuthGuard)
  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.artFilesService.findOne(id);
  }

  @UseGuards(AuthGuard)
  @Post()
  create(@Body({ schema: createArtFileSchema }) dto: CreateArtFileDto) {
    return this.artFilesService.create(dto);
  }

  @UseGuards(AuthGuard)
  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateArtFileSchema }) dto: UpdateArtFileDto,
  ) {
    return this.artFilesService.update(id, dto);
  }

  @UseGuards(AuthGuard)
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', { schema: idParamSchema }) id: string) {
    await this.artFilesService.remove(id);
  }
}
