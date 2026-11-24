import { Controller, Param, Post } from '@nestjs/common';
import { EmailDispatcherService } from './email-dispatcher.service.js';

// Compartilha o prefixo de /notifications; fica aqui para evitar dependência circular de módulos.
@Controller('notifications')
export class EmailsController {
  constructor(private readonly dispatcher: EmailDispatcherService) {}

  @Post(':id/reenviar')
  async reenviar(@Param('id') id: string) {
    await this.dispatcher.resend(id);
    return { ok: true };
  }
}
