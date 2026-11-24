import {
  type MailModuleOptions,
  LogMailTransport,
  ResendTransport,
} from '@nestjs/mail';
import { z } from 'zod';

const mailEnvSchema = z
  .object({
    // "log" só registra no console: é o padrão para ninguém enviar e-mail real sem querer.
    MAIL_TRANSPORT: z.enum(['log', 'resend']).default('log'),
    RESEND_API_KEY: z.string().optional(),
    MAIL_FROM: z
      .string()
      .min(1)
      .default('Layne Personalizados <onboarding@resend.dev>'),
    MAIL_REPLY_TO: z.string().optional(),
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    WHATSAPP_SUPORTE: z.string().optional(),
  })
  .refine((e) => e.MAIL_TRANSPORT !== 'resend' || !!e.RESEND_API_KEY, {
    message: 'RESEND_API_KEY é obrigatória quando MAIL_TRANSPORT=resend.',
    path: ['RESEND_API_KEY'],
  });

export type MailEnv = z.infer<typeof mailEnvSchema>;

/** Lê e valida as variáveis de e-mail. Falha na inicialização se algo estiver errado. */
export function loadMailEnv(env: NodeJS.ProcessEnv = process.env): MailEnv {
  const result = mailEnvSchema.safeParse(env);
  if (!result.success) {
    const detalhes = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Configuração de e-mail inválida (${detalhes}).`);
  }
  return result.data;
}

export function buildMailOptions(env: MailEnv): MailModuleOptions {
  return {
    transport:
      env.MAIL_TRANSPORT === 'resend'
        ? new ResendTransport({ apiKey: env.RESEND_API_KEY! })
        : new LogMailTransport(),
    from: env.MAIL_FROM,
    ...(env.MAIL_REPLY_TO && { replyTo: env.MAIL_REPLY_TO }),
  };
}
