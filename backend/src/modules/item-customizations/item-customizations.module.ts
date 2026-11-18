import { Module } from '@nestjs/common';
import { ItemCustomizationsController } from './item-customizations.controller.js';
import { ItemCustomizationsService } from './item-customizations.service.js';

@Module({
  controllers: [ItemCustomizationsController],
  providers: [ItemCustomizationsService],
  exports: [ItemCustomizationsService],
})
export class ItemCustomizationsModule {}
