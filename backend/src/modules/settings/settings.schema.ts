import { z } from 'zod';
import {
  TAMANHO_MAXIMO_ARTE_MB_TETO,
  TIPOS_ARTE_CONFIGURAVEIS,
} from './settings.constants.js';

/** Texto opcional: espaços nas pontas saem e vazio vira `null` (campo limpo no painel). */
const textoOpcional = (max: number, mensagem: string) =>
  z
    .string({ error: mensagem })
    .trim()
    .max(max, mensagem)
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** WhatsApp: aceita máscara; guarda só dígitos, com 55 na frente se faltar. */
const whatsappSchema = z
  .string({ error: 'WhatsApp inválido.' })
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .transform((v) => (v === '' ? null : v.length <= 11 ? `55${v}` : v))
  .refine((v) => v === null || /^55\d{10,11}$/.test(v), {
    error: 'Informe o DDD e o número, por exemplo (83) 99999-9999.',
  })
  .nullable();

export const updateSettingsSchema = z
  .object({
    storeName: z
      .string({ error: 'O nome da loja é obrigatório.' })
      .trim()
      .min(1, 'O nome da loja é obrigatório.')
      .max(80, 'O nome da loja pode ter até 80 caracteres.'),
    whatsapp: whatsappSchema,
    replyToEmail: z
      .string({ error: 'E-mail inválido.' })
      .trim()
      .transform((v) => (v === '' ? null : v))
      .pipe(z.email({ error: 'E-mail inválido.' }).nullable())
      .nullable(),
    pickupAddress: textoOpcional(
      240,
      'O endereço pode ter até 240 caracteres.',
    ),
    pickupHours: textoOpcional(
      120,
      'O horário pode ter até 120 caracteres.',
    ),
    footerPhrase: z
      .string({ error: 'A frase do rodapé é obrigatória.' })
      .trim()
      .min(1, 'A frase do rodapé é obrigatória.')
      .max(120, 'A frase do rodapé pode ter até 120 caracteres.'),
    lowStockThreshold: z
      .number({ error: 'Informe o limite de estoque baixo.' })
      .int('O limite deve ser um número inteiro.')
      .min(0, 'O limite não pode ser negativo.')
      .max(10_000, 'O limite é grande demais.'),
    allowPickup: z.boolean({ error: 'Opção de retirada inválida.' }),
    allowDelivery: z.boolean({ error: 'Opção de entrega inválida.' }),
    ordersPaused: z.boolean({ error: 'Opção de pausa inválida.' }),
    pausedMessage: textoOpcional(
      200,
      'O aviso pode ter até 200 caracteres.',
    ),
    maxArtSizeMb: z
      .number({ error: 'Informe o tamanho máximo em MB.' })
      .int('O tamanho deve ser um número inteiro.')
      .min(1, 'O tamanho mínimo é 1 MB.')
      .max(
        TAMANHO_MAXIMO_ARTE_MB_TETO,
        `O tamanho máximo permitido é ${TAMANHO_MAXIMO_ARTE_MB_TETO} MB.`,
      ),
    acceptedArtTypes: z
      .array(z.enum(TIPOS_ARTE_CONFIGURAVEIS), {
        error: 'Formato de arte inválido.',
      })
      .min(1, 'Aceite pelo menos um formato de arte.')
      .transform((lista) => [...new Set(lista)]),
  })
  .partial();

export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;

/** Regras que dependem de mais de um campo, conferidas sobre o resultado já mesclado. */
export function mensagemDeRegraCruzada(c: {
  allowPickup: boolean;
  allowDelivery: boolean;
  ordersPaused: boolean;
}): string | undefined {
  if (!c.allowPickup && !c.allowDelivery) {
    return 'Deixe ao menos uma forma de entrega ligada: retirada ou entrega.';
  }
  return undefined;
}
