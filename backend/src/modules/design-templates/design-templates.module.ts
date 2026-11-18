import { Module } from '@nestjs/common';
import { DesignTemplatesController } from './design-templates.controller.js';
import { DesignTemplatesService } from './design-templates.service.js';

@Module({
  controllers: [DesignTemplatesController],
  providers: [DesignTemplatesService],
})
export class DesignTemplatesModule {}
