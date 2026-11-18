import { Module } from '@nestjs/common';
import { ArtApprovalsController } from './art-approvals.controller.js';
import { ArtApprovalsService } from './art-approvals.service.js';

@Module({
  controllers: [ArtApprovalsController],
  providers: [ArtApprovalsService],
  exports: [ArtApprovalsService],
})
export class ArtApprovalsModule {}
