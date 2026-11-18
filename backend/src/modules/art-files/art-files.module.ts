import { Module } from '@nestjs/common';
import { ArtFilesController } from './art-files.controller.js';
import { ArtFilesService } from './art-files.service.js';

@Module({
  controllers: [ArtFilesController],
  providers: [ArtFilesService],
  exports: [ArtFilesService],
})
export class ArtFilesModule {}
