import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import type { AuthConfig } from '../../config/auth.config.js';
import { AUTH_CONFIG } from './auth.constants.js';
import { AuthGuard, extrairToken } from './auth.guard.js';
import { loginSchema, type LoginDto } from './auth.schema.js';
import { AuthService } from './auth.service.js';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';
import { COOKIE_PROPRIETARIO, opcoesCookieProprietario } from './owner.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  private opcoesCookie(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.secureCookie,
      path: '/',
    };
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(LoginRateLimitGuard)
  async login(
    @Body({ schema: loginSchema }) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, usuario } = await this.auth.login(dto.email, dto.senha);
    res.cookie(this.config.cookieName, token, {
      ...this.opcoesCookie(),
      // Sem maxAge = cookie de sessão (some ao fechar o navegador).
      ...(dto.manter && { maxAge: this.config.expiresInSeconds * 1000 }),
    });
    return { usuario };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(this.config.cookieName, this.opcoesCookie());
    res.clearCookie(COOKIE_PROPRIETARIO, opcoesCookieProprietario(this.config));
  }

  @Get('me')
  async me(@Req() req: Request) {
    const token = extrairToken(req, this.config.cookieName);
    if (!token) throw new UnauthorizedException('Não autenticado');
    return { usuario: await this.auth.verificar(token) };
  }
}

export { AuthGuard };
