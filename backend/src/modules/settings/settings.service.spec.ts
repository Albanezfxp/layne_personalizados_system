import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { modelMock } from '../../common/testing/prisma-mock.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { CONFIGURACOES_PADRAO } from './settings.constants.js';
import { SettingsService } from './settings.service.js';

function setup() {
  const storeSettings = modelMock();
  const prisma = { storeSettings };
  const service = new SettingsService(prisma as unknown as PrismaService);
  return { service, storeSettings };
}

const linha = {
  id: 1,
  updatedAt: new Date('2026-12-06T12:00:00Z'),
  ...CONFIGURACOES_PADRAO,
  acceptedArtTypes: [...CONFIGURACOES_PADRAO.acceptedArtTypes],
};

describe('SettingsService', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('sem linha no banco devolve os padrões e não grava nada', async () => {
    t.storeSettings.findUnique.mockResolvedValue(null);
    const c = await t.service.obter();
    expect(c).toMatchObject({
      storeName: 'Layne Personalizados',
      lowStockThreshold: 5,
      maxArtSizeMb: 60,
      ordersPaused: false,
    });
    expect(c).not.toHaveProperty('id');
    expect(c).not.toHaveProperty('updatedAt');
    expect(t.storeSettings.upsert).not.toHaveBeenCalled();
  });

  it('guarda a leitura na memória entre chamadas próximas', async () => {
    t.storeSettings.findUnique.mockResolvedValue(linha);
    await t.service.obter();
    await t.service.obter();
    expect(t.storeSettings.findUnique).toHaveBeenCalledTimes(1);
  });

  it('as públicas não trazem limite de estoque nem e-mail de resposta', async () => {
    t.storeSettings.findUnique.mockResolvedValue({
      ...linha,
      replyToEmail: 'interno@exemplo.com',
      lowStockThreshold: 9,
    });
    const publicas = await t.service.obterPublicas();
    expect(publicas).not.toHaveProperty('lowStockThreshold');
    expect(publicas).not.toHaveProperty('replyToEmail');
    expect(publicas).toHaveProperty('footerPhrase');
  });

  it('atualizar grava só o enviado e renova a memória', async () => {
    t.storeSettings.findUnique.mockResolvedValue(linha);
    t.storeSettings.upsert.mockResolvedValue({ ...linha, whatsapp: '5583999999999' });
    const salvo = await t.service.atualizar({ whatsapp: '5583999999999' });
    expect(t.storeSettings.upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      update: { whatsapp: '5583999999999' },
      create: { id: 1, whatsapp: '5583999999999' },
    });
    expect(salvo.whatsapp).toBe('5583999999999');
    expect((await t.service.obter()).whatsapp).toBe('5583999999999');
    expect(t.storeSettings.findUnique).toHaveBeenCalledTimes(1);
  });

  it('recusa deixar retirada e entrega desligadas, sem gravar', async () => {
    t.storeSettings.findUnique.mockResolvedValue({ ...linha, allowDelivery: false });
    await expect(
      t.service.atualizar({ allowPickup: false }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(t.storeSettings.upsert).not.toHaveBeenCalled();
  });

  it('não grava campo que não veio no corpo', async () => {
    t.storeSettings.findUnique.mockResolvedValue(linha);
    t.storeSettings.upsert.mockResolvedValue(linha);
    await t.service.atualizar({});
    const { update } = vi.mocked(t.storeSettings.upsert).mock.calls[0]![0];
    expect(update).toEqual({});
  });
});
