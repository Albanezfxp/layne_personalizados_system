import { Module } from '@nestjs/common';
import { MailModule } from '@nestjs/mail';
import { buildMailOptions, loadMailEnv } from '../../config/mail.config.js';
import { SettingsModule } from '../settings/settings.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { EmailDispatcherService } from './email-dispatcher.service.js';
import { EmailRetryTask } from './email-retry.task.js';
import { EmailsConfig } from './emails.config.js';
import { EmailsController } from './emails.controller.js';

@Module({
  imports: [
    NotificationsModule,
    SettingsModule,
    MailModule.forRootAsync({
      useFactory: () => buildMailOptions(loadMailEnv()),
    }),
  ],
  controllers: [EmailsController],
  providers: [
    { provide: EmailsConfig, useFactory: () => EmailsConfig.fromEnv() },
    EmailDispatcherService,
    EmailRetryTask,
  ],
  exports: [EmailDispatcherService],
})
export class EmailsModule {}
