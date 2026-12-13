import { Module } from '@nestjs/common';
import { buildS3Client, loadStorageEnv } from '../../config/storage.config.js';
import { SettingsModule } from '../settings/settings.module.js';
import { STORAGE_BUCKET, STORAGE_S3_CLIENT } from './storage.constants.js';
import { StorageController } from './storage.controller.js';
import { StorageService } from './storage.service.js';

@Module({
  imports: [SettingsModule],
  controllers: [StorageController],
  providers: [
    // Falha na inicialização se faltar variável R2_*.
    {
      provide: STORAGE_S3_CLIENT,
      useFactory: () => buildS3Client(loadStorageEnv()),
    },
    { provide: STORAGE_BUCKET, useFactory: () => loadStorageEnv().R2_BUCKET },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
