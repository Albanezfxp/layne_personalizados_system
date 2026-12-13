import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { loadAuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';
import { OwnerController } from './owner.controller.js';
import { OwnerGuard } from './owner.guard.js';
import { OwnerService } from './owner.service.js';

/** Global para que `@UseGuards(AuthGuard)` funcione em qualquer controller. */
@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController, OwnerController],
  providers: [
    // Falha na inicialização se JWT_SECRET/ADMIN_* faltarem.
    { provide: AUTH_CONFIG, useFactory: () => loadAuthConfig() },
    AuthService,
    AuthGuard,
    LoginRateLimitGuard,
    OwnerService,
    OwnerGuard,
  ],
  exports: [AUTH_CONFIG, AuthService, AuthGuard, OwnerService, OwnerGuard],
})
export class AuthModule {}
