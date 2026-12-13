import { describe, expect, it } from 'vitest';
import {
  mensagemDeRegraCruzada,
  updateSettingsSchema,
} from './settings.schema.js';

const ok = (dado: unknown) => updateSettingsSchema.safeParse(dado);

describe('updateSettingsSchema', () => {
  it('aceita um corpo parcial', () => {
    expect(ok({ storeName: ' Layne ' })).toMatchObject({
      success: true,
      data: { storeName: 'Layne' },
    });
    expect(ok({}).success).toBe(true);
  });

  it('normaliza o WhatsApp para dígitos com 55', () => {
    expect(ok({ whatsapp: '(83) 99999-9999' }).data?.whatsapp).toBe(
      '5583999999999',
    );
    expect(ok({ whatsapp: '+55 83 3333-4444' }).data?.whatsapp).toBe(
      '558333334444',
    );
  });

  it('WhatsApp vazio vira null; incompleto é recusado', () => {
    expect(ok({ whatsapp: '  ' }).data?.whatsapp).toBeNull();
    expect(ok({ whatsapp: '999' }).success).toBe(false);
  });

  it('e-mail vazio vira null; inválido é recusado', () => {
    expect(ok({ replyToEmail: '' }).data?.replyToEmail).toBeNull();
    expect(ok({ replyToEmail: 'loja@exemplo.com.br' }).success).toBe(true);
    expect(ok({ replyToEmail: 'sem-arroba' }).success).toBe(false);
  });

  it('textos opcionais vazios viram null', () => {
    expect(ok({ pickupAddress: '   ' }).data?.pickupAddress).toBeNull();
    expect(ok({ pickupHours: 'Seg a sex, 9h às 18h' }).data?.pickupHours).toBe(
      'Seg a sex, 9h às 18h',
    );
  });

  it('exige nome e frase do rodapé preenchidos quando enviados', () => {
    expect(ok({ storeName: '   ' }).success).toBe(false);
    expect(ok({ footerPhrase: '' }).success).toBe(false);
  });

  it('limita o tamanho de arte a 1..60 MB, inteiro', () => {
    expect(ok({ maxArtSizeMb: 0 }).success).toBe(false);
    expect(ok({ maxArtSizeMb: 61 }).success).toBe(false);
    expect(ok({ maxArtSizeMb: 2.5 }).success).toBe(false);
    expect(ok({ maxArtSizeMb: 60 }).success).toBe(true);
  });

  it('formatos: ao menos um, só os conhecidos, sem repetir', () => {
    expect(ok({ acceptedArtTypes: [] }).success).toBe(false);
    expect(ok({ acceptedArtTypes: ['gif'] }).success).toBe(false);
    expect(ok({ acceptedArtTypes: ['png', 'png', 'pdf'] }).data).toEqual({
      acceptedArtTypes: ['png', 'pdf'],
    });
  });

  it('estoque baixo: inteiro, zero ou mais', () => {
    expect(ok({ lowStockThreshold: -1 }).success).toBe(false);
    expect(ok({ lowStockThreshold: 0 }).success).toBe(true);
    expect(ok({ lowStockThreshold: 1.5 }).success).toBe(false);
  });
});

describe('mensagemDeRegraCruzada', () => {
  it('recusa desligar retirada e entrega ao mesmo tempo', () => {
    expect(
      mensagemDeRegraCruzada({
        allowPickup: false,
        allowDelivery: false,
        ordersPaused: false,
      }),
    ).toMatch(/ao menos uma forma de entrega/);
    expect(
      mensagemDeRegraCruzada({
        allowPickup: true,
        allowDelivery: false,
        ordersPaused: false,
      }),
    ).toBeUndefined();
  });
});
