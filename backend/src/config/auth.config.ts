import { z } from 'zod';

const authEnvSchema = z.object({
  ADMIN_EMAIL: z.string().trim().min(1, 'é obrigatória'),
  ADMIN_PASSWORD: z.string().min(1, 'é obrigatória'),
  JWT_SECRET: z.string().min(32, 'precisa ter ao menos 32 caracteres'),
  // Ex.: 30m, 8h, 7d (ou número de segundos).
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]?$/, 'use o formato 30m, 8h, 7d')
    .default('8h'),
  AUTH_COOKIE_NAME: z.string().min(1).default('layne_admin_token'),
  NODE_ENV: z.string().optional(),
  // Senha única do proprietário. Vazia = valores financeiros trancados.
  OWNER_PASSWORD: z.string().default(''),
});

export interface AuthConfig {
  adminEmail: string;
  adminPassword: string;
  jwtSecret: string;
  /** Duração do token e do cookie "manter conectado", em segundos. */
  expiresInSeconds: number;
  cookieName: string;
  secureCookie: boolean;
  ownerPassword: string;
}

const UNIDADES: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };

export function parseDuracaoEmSegundos(valor: string): number {
  const m = /^(\d+)([smhd]?)$/.exec(valor);
  if (!m) throw new Error(`Duração inválida: ${valor}`);
  return Number(m[1]) * UNIDADES[m[2] || 's']!;
}

/** Lê e valida as variáveis de autenticação. Falha na inicialização se algo faltar. */
export function loadAuthConfig(
  env: NodeJS.ProcessEnv = process.env,
): AuthConfig {
  const result = authEnvSchema.safeParse(env);
  if (!result.success) {
    const detalhes = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Configuração de autenticação inválida (${detalhes}).`);
  }
  const e = result.data;
  return {
    adminEmail: e.ADMIN_EMAIL,
    adminPassword: e.ADMIN_PASSWORD,
    jwtSecret: e.JWT_SECRET,
    expiresInSeconds: parseDuracaoEmSegundos(e.JWT_EXPIRES_IN),
    cookieName: e.AUTH_COOKIE_NAME,
    secureCookie: e.NODE_ENV === 'production',
    ownerPassword: e.OWNER_PASSWORD,
  };
}
