import { loadMailEnv } from '../../config/mail.config.js';

/** Dados de configuração usados para montar os e-mails (links e suporte). */
export class EmailsConfig {
  constructor(
    readonly frontendUrl: string,
    readonly whatsappSuporte?: string,
  ) {}

  static fromEnv(): EmailsConfig {
    const env = loadMailEnv();
    return new EmailsConfig(
      env.FRONTEND_URL.replace(/\/+$/, ''),
      env.WHATSAPP_SUPORTE,
    );
  }

  linkAcompanhamento(trackingToken: string): string {
    return `${this.frontendUrl}/pedido/${trackingToken}`;
  }

  linkWhatsapp(): string | undefined {
    const numero = this.whatsappSuporte?.replace(/\D/g, '');
    return numero ? `https://wa.me/${numero}` : undefined;
  }
}
