import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { OwnerService } from './owner.service.js';

/** Rota só do proprietário. Uso: `@UseGuards(AuthGuard, OwnerGuard)`. */
@Injectable()
export class OwnerGuard implements CanActivate {
  constructor(private readonly owner: OwnerService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    if (await this.owner.autorizado(req)) return true;
    throw new ForbiddenException('Informe a senha do proprietário.');
  }
}
