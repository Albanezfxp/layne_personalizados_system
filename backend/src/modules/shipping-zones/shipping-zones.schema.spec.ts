import { describe, expect, it } from 'vitest';
import {
  createNeighborhoodSchema,
  createShippingZoneSchema,
  moveNeighborhoodsSchema,
  updateShippingZoneSchema,
} from './shipping-zones.schema.js';

describe('createShippingZoneSchema', () => {
  it('aceita nome, valor e prazo; o valor sai com 2 casas', () => {
    const r = createShippingZoneSchema.parse({
      name: '  Moto central ',
      fee: 6,
      estimatedDays: 1,
    });
    expect(r).toMatchObject({
      name: 'Moto central',
      fee: '6.00',
      estimatedDays: 1,
    });
  });

  it('aceita o valor como texto', () => {
    expect(createShippingZoneSchema.parse({ name: 'A', fee: '12.5' }).fee).toBe(
      '12.50',
    );
  });

  it.each([
    [{ fee: 5 }, 'sem nome'],
    [{ name: ' ', fee: 5 }, 'nome vazio'],
    [{ name: 'A' }, 'sem valor'],
    [{ name: 'A', fee: -1 }, 'valor negativo'],
    [{ name: 'A', fee: 'abc' }, 'valor não numérico'],
    [{ name: 'A', fee: 5, estimatedDays: 1.5 }, 'prazo quebrado'],
    [{ name: 'A', fee: 5, estimatedDays: -1 }, 'prazo negativo'],
  ])('recusa %j (%s)', (corpo, _motivo) => {
    expect(createShippingZoneSchema.safeParse(corpo).success).toBe(false);
  });
});

describe('updateShippingZoneSchema', () => {
  it('aceita só os campos enviados', () => {
    expect(updateShippingZoneSchema.parse({ aConfirmar: false })).toEqual({
      aConfirmar: false,
    });
  });

  it('permite limpar o prazo com null', () => {
    expect(updateShippingZoneSchema.parse({ estimatedDays: null })).toEqual({
      estimatedDays: null,
    });
  });
});

describe('moveNeighborhoodsSchema', () => {
  it('aceita grupo existente', () => {
    expect(
      moveNeighborhoodsSchema.safeParse({ ids: ['a'], zoneId: 'z' }).success,
    ).toBe(true);
  });

  it('aceita grupo novo', () => {
    expect(
      moveNeighborhoodsSchema.safeParse({
        ids: ['a'],
        newZone: { name: 'N', fee: 7 },
      }).success,
    ).toBe(true);
  });

  it.each([
    [{ ids: ['a'] }, 'sem destino'],
    [
      { ids: ['a'], zoneId: 'z', newZone: { name: 'N', fee: 7 } },
      'dois destinos',
    ],
    [{ ids: [], zoneId: 'z' }, 'nenhum bairro'],
    [
      { ids: Array.from({ length: 201 }, (_, i) => String(i)), zoneId: 'z' },
      'bairros demais',
    ],
  ])('recusa %#: %s', (corpo, _motivo) => {
    expect(moveNeighborhoodsSchema.safeParse(corpo).success).toBe(false);
  });
});

describe('createNeighborhoodSchema', () => {
  it('aceita cidade atendida, nome e grupo (nome sem espaços nas pontas)', () => {
    expect(
      createNeighborhoodSchema.parse({
        city: 'Cabedelo',
        name: ' Bairro Novo ',
        zoneId: 'z',
      }),
    ).toEqual({ city: 'Cabedelo', name: 'Bairro Novo', zoneId: 'z' });
  });

  it.each([
    [{ city: 'Santa Rita', name: 'X', zoneId: 'z' }, 'cidade fora da área'],
    [{ city: 'Cabedelo', name: ' ', zoneId: 'z' }, 'nome vazio'],
    [{ city: 'Cabedelo', name: 'X' }, 'sem grupo'],
  ])('recusa %j (%s)', (corpo, _motivo) => {
    expect(createNeighborhoodSchema.safeParse(corpo).success).toBe(false);
  });
});
