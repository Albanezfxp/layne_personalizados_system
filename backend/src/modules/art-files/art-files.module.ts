import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module.js';
import { ArtFilesController } from './art-files.controller.js';
import { ArtFilesService } from './art-files.service.js';

@Module({
  imports: [StorageModule],
  controllers: [ArtFilesController],
  providers: [ArtFilesService],
  exports: [ArtFilesService],
})
export class ArtFilesModule {}
