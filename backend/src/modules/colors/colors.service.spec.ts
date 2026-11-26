import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ColorsService } from './colors.service.js';
import { createColorSchema } from './colors.schema.js';

function setup() {
  const color = modelMock();
  const prisma = { color, $transaction: vi.fn() };
  const service = new ColorsService(prisma as unknown as PrismaService);
  return { service, prisma, color };
}

describe('ColorsService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('lista ordenando por order e name', async () => {
    ctx.prisma.$transaction.mockResolvedValue([[{ id: 'c1' }], 1]);
    await ctx.service.findAll({ page: 1, limit: 20 });
    expect(ctx.color.findMany).toHaveBeenCalledWith({
      where: {},
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
      skip: 0,
      take: 20,
    });
  });

  it('gera o slug a partir do nome na criação', async () => {
    ctx.color.findMany.mockResolvedValue([]);
    ctx.color.create.mockResolvedValue({ id: 'c1' });
    await ctx.service.create({ name: 'Rosa Chiclete', hex: '#F4274F' });
    expect(ctx.color.create).toHaveBeenCalledWith({
      data: { name: 'Rosa Chiclete', hex: '#F4274F', slug: 'rosa-chiclete' },
    });
  });

  it('usa sufixo quando o slug já existe (ex.: "Rosa" renomeada para "Rosa chiclete")', async () => {
    ctx.color.findMany.mockResolvedValue([{ slug: 'rosa' }]);
    ctx.color.create.mockResolvedValue({ id: 'c2' });
    await ctx.service.create({ name: 'Rosa', hex: '#FF0000' });
    expect(ctx.color.create.mock.calls[0][0].data.slug).toBe('rosa-2');
  });

  it('renomear não altera o slug', async () => {
    ctx.color.update.mockResolvedValue({ id: 'c1' });
    await ctx.service.update('c1', { name: 'Rosa chiclete' });
    expect(ctx.color.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { name: 'Rosa chiclete' },
    });
  });

  it('nome repetido vira 409', async () => {
    ctx.color.findMany.mockResolvedValue([]);
    ctx.color.create.mockRejectedValue(prismaError('P2002'));
    await expect(
      ctx.service.create({ name: 'Rosa', hex: '#FF0000' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('excluir cor em uso vira 409', async () => {
    ctx.color.delete.mockRejectedValue(prismaError('P2003'));
    await expect(ctx.service.remove('c1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('404 quando a cor não existe', async () => {
    ctx.color.findUnique.mockResolvedValue(null);
    await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('createColorSchema', () => {
  it('normaliza o hex para maiúsculas e rejeita formato inválido', () => {
    const ok = createColorSchema.safeParse({ name: 'Rosa', hex: '#f4274f' });
    expect(ok.success && ok.data.hex).toBe('#F4274F');
    expect(
      createColorSchema.safeParse({ name: 'Rosa', hex: 'F4274F' }).success,
    ).toBe(false);
  });

  it('não aceita slug no payload (o slug é gerado)', () => {
    const r = createColorSchema.safeParse({
      name: 'Rosa',
      hex: '#F4274F',
      slug: 'outro',
    });
    expect(r.success && 'slug' in r.data).toBe(false);
  });
});
