import type { AuthConfig } from '../../config/auth.config.js';

/** Configuração fixa usada só nos testes. */
export const configTeste: AuthConfig = {
  adminEmail: 'Admin@Layne.com',
  adminPassword: 'Senha$321',
  jwtSecret: 'x'.repeat(48),
  expiresInSeconds: 3600,
  cookieName: 'layne_admin_token',
  secureCookie: true,
  ownerPassword: 'Dono$987',
};
