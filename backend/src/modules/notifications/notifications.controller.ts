import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  type CreateNotificationDto,
  type ListNotificationsQuery,
  type MarkFailedDto,
  type UpdateNotificationDto,
  createNotificationSchema,
  idParamSchema,
  listNotificationsQuerySchema,
  markFailedSchema,
  updateNotificationSchema,
} from './notifications.schema.js';
import { NotificationsService } from './notifications.service.js';
import { AuthGuard } from '../auth/auth.guard.js';

@UseGuards(AuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  findAll(
    @Query({ schema: listNotificationsQuerySchema })
    query: ListNotificationsQuery,
  ) {
    return this.service.findAll(query);
  }

  @Post()
  create(
    @Body({ schema: createNotificationSchema }) body: CreateNotificationDto,
  ) {
    return this.service.create(body);
  }

  // Rotas específicas antes de ':id'.
  @Patch(':id/mark-sent')
  markSent(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.markSent(id);
  }

  @Patch(':id/mark-failed')
  markFailed(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: markFailedSchema }) body: MarkFailedDto,
  ) {
    return this.service.markFailed(id, body.error);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: string,
    @Body({ schema: updateNotificationSchema }) body: UpdateNotificationDto,
  ) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id', { schema: idParamSchema }) id: string) {
    return this.service.remove(id);
  }
}
