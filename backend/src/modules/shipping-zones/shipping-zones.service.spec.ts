import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../database/prisma.service.js';
import { modelMock, prismaError } from '../../common/testing/prisma-mock.js';
import { ShippingZonesService } from './shipping-zones.service.js';

function setup() {
  const shippingZone = modelMock();
  const prisma = { shippingZone, $transaction: vi.fn() };
  const service = new ShippingZonesService(prisma as unknown as PrismaService);
  return { service, prisma, shippingZone };
}

const zone = (over: Record<string, unknown> = {}) => ({
  id: 'z1',
  name: 'Zona',
  neighborhood: null,
  cepStart: null,
  cepEnd: null,
  fee: '10',
  estimatedDays: 2,
  active: true,
  ...over,
});

describe('ShippingZonesService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  describe('findAll', () => {
    it('lista sem filtro, ordenando por nome e paginando', async () => {
      const { service, prisma, shippingZone } = ctx;
      prisma.$transaction.mockResolvedValue([[{ id: 'z1' }], 25]);
      const res = await service.findAll({ page: 2, limit: 10 } as never);
      expect(shippingZone.findMany).toHaveBeenCalledWith({
        where: undefined,
        orderBy: { name: 'asc' },
        skip: 10,
        take: 10,
      });
      expect(shippingZone.count).toHaveBeenCalledWith({ where: undefined });
      expect(res.data).toEqual([{ id: 'z1' }]);
      expect(res.meta).toMatchObject({
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('filtra por active=true', async () => {
      const { service, prisma, shippingZone } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, active: true } as never);
      expect(shippingZone.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { active: true } }),
      );
      expect(shippingZone.count).toHaveBeenCalledWith({
        where: { active: true },
      });
    });

    it('filtra por active=false (não ignora o valor falso)', async () => {
      const { service, prisma, shippingZone } = ctx;
      prisma.$transaction.mockResolvedValue([[], 0]);
      await service.findAll({ page: 1, limit: 20, active: false } as never);
      expect(shippingZone.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { active: false } }),
      );
      expect(shippingZone.count).toHaveBeenCalledWith({
        where: { active: false },
      });
    });
  });

  describe('findOne', () => {
    it('retorna a zona', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(zone());
      await expect(ctx.service.findOne('z1')).resolves.toMatchObject({
        id: 'z1',
      });
      expect(ctx.shippingZone.findUnique).toHaveBeenCalledWith({
        where: { id: 'z1' },
      });
    });

    it('404 quando não existe', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(null);
      await expect(ctx.service.findOne('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('cria passando o dto direto ao Prisma', async () => {
      const dto = { name: 'Centro', neighborhood: 'Centro', fee: 12 };
      ctx.shippingZone.create.mockResolvedValue({ id: 'z1', ...dto });
      const res = await ctx.service.create(dto as never);
      expect(ctx.shippingZone.create).toHaveBeenCalledWith({ data: dto });
      expect(res).toMatchObject({ id: 'z1' });
    });

    it('409 em P2002', async () => {
      ctx.shippingZone.create.mockRejectedValue(prismaError('P2002'));
      await expect(ctx.service.create({} as never)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('400 em P2003', async () => {
      ctx.shippingZone.create.mockRejectedValue(prismaError('P2003'));
      await expect(ctx.service.create({} as never)).rejects.toMatchObject({
        message: 'Referência inválida',
      });
    });

    it('404 em P2025', async () => {
      ctx.shippingZone.create.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.create({} as never)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.shippingZone.create.mockRejectedValue(boom);
      await expect(ctx.service.create({} as never)).rejects.toBe(boom);
    });

    it('repassa erros Prisma com código não mapeado', async () => {
      const err = prismaError('P9999');
      ctx.shippingZone.create.mockRejectedValue(err);
      await expect(ctx.service.create({} as never)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('404 quando a zona não existe, sem atualizar', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(null);
      await expect(
        ctx.service.update('x', { name: 'N' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.shippingZone.update).not.toHaveBeenCalled();
    });

    it('atualiza só o nome mantendo o registro válido', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ neighborhood: 'Centro' }),
      );
      ctx.shippingZone.update.mockResolvedValue({ id: 'z1' });
      await ctx.service.update('z1', { name: 'Novo' } as never);
      expect(ctx.shippingZone.update).toHaveBeenCalledWith({
        where: { id: 'z1' },
        data: { name: 'Novo' },
      });
    });

    it('400 se remover o bairro de uma zona sem faixa de CEP', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ neighborhood: 'Centro' }),
      );
      const p = ctx.service.update('z1', { neighborhood: null } as never);
      await expect(p).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.shippingZone.update).not.toHaveBeenCalled();
    });

    it('permite remover o bairro quando já há faixa de CEP', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({
          neighborhood: 'Centro',
          cepStart: '01000000',
          cepEnd: '01999999',
        }),
      );
      ctx.shippingZone.update.mockResolvedValue({ id: 'z1' });
      await ctx.service.update('z1', { neighborhood: null } as never);
      expect(ctx.shippingZone.update).toHaveBeenCalled();
    });

    it('400 se informar só cepStart em zona sem cepEnd', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ neighborhood: 'Centro' }),
      );
      await expect(
        ctx.service.update('z1', { cepStart: '01000000' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('400 se o novo cepStart ficar maior que o cepEnd atual', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ cepStart: '01000000', cepEnd: '01999999' }),
      );
      await expect(
        ctx.service.update('z1', { cepStart: '05000000' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('400 se o novo cepEnd ficar menor que o cepStart atual', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ cepStart: '01000000', cepEnd: '01999999' }),
      );
      await expect(
        ctx.service.update('z1', { cepEnd: '00500000' } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('a mensagem do 400 lista as regras violadas', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ cepStart: '01000000', cepEnd: '01999999' }),
      );
      await expect(
        ctx.service.update('z1', { cepEnd: null } as never),
      ).rejects.toMatchObject({
        response: {
          message: expect.arrayContaining(['Informe cepStart e cepEnd juntos']),
        },
      });
    });

    it('aceita trocar a faixa inteira', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ cepStart: '01000000', cepEnd: '01999999' }),
      );
      ctx.shippingZone.update.mockResolvedValue({ id: 'z1' });
      const dto = { cepStart: '02000000', cepEnd: '02999999' };
      await ctx.service.update('z1', dto as never);
      expect(ctx.shippingZone.update).toHaveBeenCalledWith({
        where: { id: 'z1' },
        data: dto,
      });
    });

    it('409 em P2002', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ neighborhood: 'Centro' }),
      );
      ctx.shippingZone.update.mockRejectedValue(prismaError('P2002'));
      await expect(
        ctx.service.update('z1', { name: 'N' } as never),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('404 em P2025 (removida entre a leitura e a escrita)', async () => {
      ctx.shippingZone.findUnique.mockResolvedValue(
        zone({ neighborhood: 'Centro' }),
      );
      ctx.shippingZone.update.mockRejectedValue(prismaError('P2025'));
      await expect(
        ctx.service.update('z1', { name: 'N' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('remove', () => {
    it('exclui a zona', async () => {
      ctx.shippingZone.delete.mockResolvedValue({ id: 'z1' });
      await expect(ctx.service.remove('z1')).resolves.toEqual({ id: 'z1' });
      expect(ctx.shippingZone.delete).toHaveBeenCalledWith({
        where: { id: 'z1' },
      });
    });

    it('404 em P2025', async () => {
      ctx.shippingZone.delete.mockRejectedValue(prismaError('P2025'));
      await expect(ctx.service.remove('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('400 em P2003 sugerindo desativar em vez de excluir', async () => {
      ctx.shippingZone.delete.mockRejectedValue(prismaError('P2003'));
      const p = ctx.service.remove('z1');
      await expect(p).rejects.toBeInstanceOf(BadRequestException);
      await expect(p).rejects.toThrow(/desative-a em vez de excluir/);
    });

    it('repassa erros desconhecidos', async () => {
      const boom = new Error('boom');
      ctx.shippingZone.delete.mockRejectedValue(boom);
      await expect(ctx.service.remove('z1')).rejects.toBe(boom);
    });
  });

  describe('quote', () => {
    it('consulta apenas zonas ativas', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([]);
      await expect(
        ctx.service.quote({ cep: '01310100' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(ctx.shippingZone.findMany).toHaveBeenCalledWith({
        where: { active: true },
        orderBy: { name: 'asc' },
      });
    });

    it('casa por faixa de CEP e retorna zone, fee e estimatedDays', async () => {
      const z = zone({
        cepStart: '01000000',
        cepEnd: '01999999',
        fee: '15.5',
        estimatedDays: 3,
      });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({ cep: '01310100' } as never);
      expect(res).toEqual({ zone: z, fee: '15.5', estimatedDays: 3 });
    });

    it('faixa é inclusiva na ponta inicial', async () => {
      const z = zone({ cepStart: '01000000', cepEnd: '01999999' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({ cep: '01000000' } as never);
      expect(res.zone).toBe(z);
    });

    it('faixa é inclusiva na ponta final', async () => {
      const z = zone({ cepStart: '01000000', cepEnd: '01999999' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({ cep: '01999999' } as never);
      expect(res.zone).toBe(z);
    });

    it('não casa CEP logo antes ou logo depois da faixa', async () => {
      const z = zone({ cepStart: '01000000', cepEnd: '01999999' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      await expect(
        ctx.service.quote({ cep: '00999999' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        ctx.service.quote({ cep: '02000000' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('ignora zonas sem faixa completa ao casar por CEP', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ id: 'a', neighborhood: 'Centro' }),
        zone({ id: 'b', cepStart: '01000000', cepEnd: null }),
      ]);
      await expect(
        ctx.service.quote({ cep: '01310100' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('casa por bairro ignorando caixa e acentos', async () => {
      const z = zone({ neighborhood: 'Santa Cecília' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({
        neighborhood: 'santa cecilia',
      } as never);
      expect(res.zone).toBe(z);
    });

    it('casa por bairro com acento na consulta e caixa diferente', async () => {
      const z = zone({ neighborhood: 'santa cecilia' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({
        neighborhood: 'SANTA CECÍLIA',
      } as never);
      expect(res.zone).toBe(z);
    });

    it('colapsa espaços extras ao comparar bairros', async () => {
      const z = zone({ neighborhood: 'Vila  Mariana ' });
      ctx.shippingZone.findMany.mockResolvedValue([z]);
      const res = await ctx.service.quote({
        neighborhood: ' vila mariana',
      } as never);
      expect(res.zone).toBe(z);
    });

    it('bairro precisa ser igual, não apenas parecido', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ neighborhood: 'Santa Cecília' }),
      ]);
      await expect(
        ctx.service.quote({ neighborhood: 'Santa' } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('faixa de CEP tem prioridade sobre o bairro', async () => {
      const byCep = zone({
        id: 'cep',
        name: 'Z',
        cepStart: '01000000',
        cepEnd: '01999999',
      });
      const byBairro = zone({
        id: 'bairro',
        name: 'A',
        neighborhood: 'Bela Vista',
      });
      // byBairro vem primeiro na lista (ordem por nome), mas o CEP vence.
      ctx.shippingZone.findMany.mockResolvedValue([byBairro, byCep]);
      const res = await ctx.service.quote({
        cep: '01310100',
        neighborhood: 'Bela Vista',
      } as never);
      expect(res.zone.id).toBe('cep');
    });

    it('cai para o bairro quando o CEP não casa nenhuma faixa', async () => {
      const byBairro = zone({ id: 'bairro', neighborhood: 'Bela Vista' });
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ id: 'cep', cepStart: '01000000', cepEnd: '01999999' }),
        byBairro,
      ]);
      const res = await ctx.service.quote({
        cep: '09999999',
        neighborhood: 'bela vista',
      } as never);
      expect(res.zone.id).toBe('bairro');
    });

    it('retorna a primeira zona quando várias casam', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ id: 'a', neighborhood: 'Centro' }),
        zone({ id: 'b', neighborhood: 'centro' }),
      ]);
      const res = await ctx.service.quote({ neighborhood: 'Centro' } as never);
      expect(res.zone.id).toBe('a');
    });

    it('404 "Não entregamos nessa região" quando nada casa', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ neighborhood: 'Centro' }),
      ]);
      const p = ctx.service.quote({
        cep: '99999999',
        neighborhood: 'Outro',
      } as never);
      await expect(p).rejects.toBeInstanceOf(NotFoundException);
      await expect(p).rejects.toThrow('Não entregamos nessa região');
    });

    it('sem cep e sem bairro (consulta vazia) o service responde 404', async () => {
      // A validação 400 dessa situação é feita pelo quoteQuerySchema.
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ neighborhood: 'Centro' }),
      ]);
      await expect(ctx.service.quote({} as never)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('retorna estimatedDays nulo quando a zona não define prazo', async () => {
      ctx.shippingZone.findMany.mockResolvedValue([
        zone({ neighborhood: 'Centro', estimatedDays: null }),
      ]);
      const res = await ctx.service.quote({ neighborhood: 'Centro' } as never);
      expect(res.estimatedDays).toBeNull();
    });
  });
});
