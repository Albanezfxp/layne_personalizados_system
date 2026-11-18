import { describe, expect, it } from 'vitest';
import {
  createShippingZoneSchema,
  listShippingZonesQuerySchema,
  quoteQuerySchema,
  updateShippingZoneSchema,
  validateZoneRules,
} from './shipping-zones.schema.js';

const byNeighborhood = { name: 'Centro', neighborhood: 'Centro', fee: 10 };
const byRange = {
  name: 'Faixa',
  cepStart: '01000-000',
  cepEnd: '01999-999',
  fee: 10,
};

function messages(result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) {
  return result.error?.issues.map((i) => i.message) ?? [];
}

describe('createShippingZoneSchema', () => {
  it('aceita zona por bairro', () => {
    const r = createShippingZoneSchema.safeParse(byNeighborhood);
    expect(r.success).toBe(true);
  });

  it('aceita zona por faixa de CEP e normaliza para 8 dígitos', () => {
    const r = createShippingZoneSchema.safeParse(byRange);
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      cepStart: '01000000',
      cepEnd: '01999999',
    });
  });

  it('aceita bairro e faixa juntos', () => {
    const r = createShippingZoneSchema.safeParse({
      ...byRange,
      neighborhood: 'Centro',
    });
    expect(r.success).toBe(true);
  });

  it('aceita CEP com pontos e hífen', () => {
    const r = createShippingZoneSchema.safeParse({
      ...byRange,
      cepStart: '01.000-000',
    });
    expect(r.data?.cepStart).toBe('01000000');
  });

  it('aceita faixa de um único CEP (início = fim)', () => {
    const r = createShippingZoneSchema.safeParse({
      ...byRange,
      cepStart: '01310100',
      cepEnd: '01310-100',
    });
    expect(r.success).toBe(true);
  });

  it('não define active por padrão (fica undefined)', () => {
    const r = createShippingZoneSchema.safeParse(byNeighborhood);
    expect(r.data?.active).toBeUndefined();
  });

  it('aceita active booleano', () => {
    const r = createShippingZoneSchema.safeParse({
      ...byNeighborhood,
      active: false,
    });
    expect(r.data?.active).toBe(false);
  });

  it('rejeita active não booleano', () => {
    const r = createShippingZoneSchema.safeParse({
      ...byNeighborhood,
      active: 'true',
    });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('Campo ativo inválido');
  });

  describe('nome', () => {
    it('é obrigatório', () => {
      const r = createShippingZoneSchema.safeParse({
        neighborhood: 'Centro',
        fee: 10,
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Nome é obrigatório');
    });

    it('rejeita nome vazio ou só com espaços', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        name: '   ',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Nome é obrigatório');
    });

    it('aplica trim', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        name: '  Centro  ',
      });
      expect(r.data?.name).toBe('Centro');
    });
  });

  describe('bairro', () => {
    it('aplica trim', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        neighborhood: '  Bela Vista ',
      });
      expect(r.data?.neighborhood).toBe('Bela Vista');
    });

    it('bairro em branco é inválido', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        neighborhood: '   ',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Bairro inválido');
    });
  });

  describe('CEP', () => {
    it('rejeita CEP com menos de 8 dígitos', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepStart: '0100',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('CEP deve ter 8 dígitos');
    });

    it('rejeita CEP com mais de 8 dígitos', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepEnd: '019999999',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('CEP deve ter 8 dígitos');
    });

    it('rejeita CEP sem dígitos', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepStart: 'abcdefgh',
      });
      expect(r.success).toBe(false);
    });

    it('rejeita CEP numérico (não string)', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepStart: 1000000,
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('CEP inválido');
    });
  });

  describe('regras cruzadas', () => {
    it('exige bairro ou faixa de CEP', () => {
      const r = createShippingZoneSchema.safeParse({ name: 'X', fee: 10 });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain(
        'Informe o bairro ou a faixa de CEP (cepStart e cepEnd)',
      );
    });

    it('bairro nulo e CEPs nulos também falham', () => {
      const r = createShippingZoneSchema.safeParse({
        name: 'X',
        fee: 10,
        neighborhood: null,
        cepStart: null,
        cepEnd: null,
      });
      expect(r.success).toBe(false);
    });

    it('só cepStart é erro', () => {
      const r = createShippingZoneSchema.safeParse({
        name: 'X',
        fee: 10,
        cepStart: '01000000',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Informe cepStart e cepEnd juntos');
    });

    it('só cepEnd é erro', () => {
      const r = createShippingZoneSchema.safeParse({
        name: 'X',
        fee: 10,
        cepEnd: '01000000',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Informe cepStart e cepEnd juntos');
    });

    it('só um CEP é erro mesmo com bairro informado', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        cepStart: '01000000',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Informe cepStart e cepEnd juntos');
    });

    it('só um CEP não gera também a mensagem de "bairro ou faixa"', () => {
      const r = createShippingZoneSchema.safeParse({
        name: 'X',
        fee: 10,
        cepStart: '01000000',
      });
      expect(messages(r)).not.toContain(
        'Informe o bairro ou a faixa de CEP (cepStart e cepEnd)',
      );
    });

    it('cepStart maior que cepEnd é erro', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepStart: '02000-000',
        cepEnd: '01000-000',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('cepStart não pode ser maior que cepEnd');
    });

    it('compara CEPs já normalizados (com hífen)', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byRange,
        cepStart: '01310-100',
        cepEnd: '01310-099',
      });
      expect(r.success).toBe(false);
    });
  });

  describe('fee', () => {
    it('aceita número', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: 12.5,
      });
      expect(r.data?.fee).toBe(12.5);
    });

    it('aceita string numérica e mantém como string', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: '12.50',
      });
      expect(r.success).toBe(true);
      expect(r.data?.fee).toBe('12.50');
    });

    it('aceita zero (frete grátis)', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: 0,
      });
      expect(r.success).toBe(true);
    });

    it('rejeita número negativo', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: -1,
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('O frete não pode ser negativo');
    });

    it('rejeita string negativa', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: '-5',
      });
      expect(r.success).toBe(false);
    });

    it('rejeita string não numérica', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        fee: 'abc',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Valor do frete inválido');
    });

    it('rejeita NaN e Infinity', () => {
      expect(
        createShippingZoneSchema.safeParse({
          ...byNeighborhood,
          fee: Number.NaN,
        }).success,
      ).toBe(false);
      expect(
        createShippingZoneSchema.safeParse({
          ...byNeighborhood,
          fee: Number.POSITIVE_INFINITY,
        }).success,
      ).toBe(false);
    });

    it('é obrigatório', () => {
      const r = createShippingZoneSchema.safeParse({
        name: 'X',
        neighborhood: 'Centro',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Valor do frete inválido');
    });
  });

  describe('estimatedDays', () => {
    it('é opcional e aceita null', () => {
      expect(createShippingZoneSchema.safeParse(byNeighborhood).success).toBe(
        true,
      );
      expect(
        createShippingZoneSchema.safeParse({
          ...byNeighborhood,
          estimatedDays: null,
        }).success,
      ).toBe(true);
    });

    it('aceita inteiro e zero', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        estimatedDays: 0,
      });
      expect(r.data?.estimatedDays).toBe(0);
    });

    it('rejeita decimal', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        estimatedDays: 1.5,
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Prazo deve ser inteiro');
    });

    it('rejeita negativo', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        estimatedDays: -1,
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Prazo não pode ser negativo');
    });

    it('rejeita string', () => {
      const r = createShippingZoneSchema.safeParse({
        ...byNeighborhood,
        estimatedDays: '2',
      });
      expect(r.success).toBe(false);
      expect(messages(r)).toContain('Prazo inválido');
    });
  });
});

describe('updateShippingZoneSchema', () => {
  it('aceita objeto vazio', () => {
    expect(updateShippingZoneSchema.safeParse({}).success).toBe(true);
  });

  it('aceita atualização parcial só com o nome', () => {
    const r = updateShippingZoneSchema.safeParse({ name: ' Novo ' });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ name: 'Novo' });
  });

  it('aceita só um CEP (a regra cruzada fica para o service)', () => {
    const r = updateShippingZoneSchema.safeParse({ cepStart: '01000-000' });
    expect(r.success).toBe(true);
    expect(r.data?.cepStart).toBe('01000000');
  });

  it('não exige bairro nem faixa', () => {
    const r = updateShippingZoneSchema.safeParse({ fee: 5 });
    expect(r.success).toBe(true);
  });

  it('aceita nulos para limpar campos', () => {
    const r = updateShippingZoneSchema.safeParse({
      neighborhood: null,
      cepStart: null,
      cepEnd: null,
      estimatedDays: null,
    });
    expect(r.success).toBe(true);
  });

  it('mantém as validações de formato dos campos informados', () => {
    expect(updateShippingZoneSchema.safeParse({ fee: -1 }).success).toBe(false);
    expect(updateShippingZoneSchema.safeParse({ name: '  ' }).success).toBe(
      false,
    );
    expect(updateShippingZoneSchema.safeParse({ cepEnd: '123' }).success).toBe(
      false,
    );
  });

  it('não preenche defaults para campos ausentes', () => {
    const r = updateShippingZoneSchema.safeParse({});
    expect(r.data).toEqual({});
  });
});

describe('validateZoneRules', () => {
  function run(data: Parameters<typeof validateZoneRules>[0]) {
    const msgs: string[] = [];
    validateZoneRules(data, { addIssue: (i) => msgs.push(i.message) });
    return msgs;
  }

  it('sem erros para bairro', () => {
    expect(run({ neighborhood: 'Centro' })).toEqual([]);
  });

  it('sem erros para faixa válida', () => {
    expect(run({ cepStart: '01000000', cepEnd: '01000000' })).toEqual([]);
  });

  it('erro quando nada é informado', () => {
    expect(run({})).toHaveLength(1);
  });

  it('erro quando só um CEP é informado', () => {
    expect(run({ cepEnd: '01000000' })).toEqual([
      'Informe cepStart e cepEnd juntos',
    ]);
  });

  it('erro quando início > fim', () => {
    expect(run({ cepStart: '02000000', cepEnd: '01000000' })).toEqual([
      'cepStart não pode ser maior que cepEnd',
    ]);
  });
});

describe('listShippingZonesQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listShippingZonesQuerySchema.safeParse({});
    expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte active "true" e "false" para booleano', () => {
    expect(
      listShippingZonesQuerySchema.safeParse({ active: 'true' }).data?.active,
    ).toBe(true);
    expect(
      listShippingZonesQuerySchema.safeParse({ active: 'false' }).data?.active,
    ).toBe(false);
  });

  it('rejeita active inválido', () => {
    const r = listShippingZonesQuerySchema.safeParse({ active: 'sim' });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain("active deve ser 'true' ou 'false'");
  });

  it('converte page e limit de string', () => {
    const r = listShippingZonesQuerySchema.safeParse({
      page: '3',
      limit: '50',
    });
    expect(r.data).toMatchObject({ page: 3, limit: 50 });
  });

  it('rejeita limit acima de 100 e page menor que 1', () => {
    expect(listShippingZonesQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
    expect(listShippingZonesQuerySchema.safeParse({ page: 0 }).success).toBe(
      false,
    );
  });
});

describe('quoteQuerySchema', () => {
  it('aceita só cep e normaliza', () => {
    const r = quoteQuerySchema.safeParse({ cep: '01310-100' });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ cep: '01310100' });
  });

  it('aceita só bairro (com trim)', () => {
    const r = quoteQuerySchema.safeParse({ neighborhood: '  Centro ' });
    expect(r.data).toEqual({ neighborhood: 'Centro' });
  });

  it('aceita cep e bairro juntos', () => {
    const r = quoteQuerySchema.safeParse({
      cep: '01310100',
      neighborhood: 'Centro',
    });
    expect(r.success).toBe(true);
  });

  it('rejeita consulta sem cep e sem bairro', () => {
    const r = quoteQuerySchema.safeParse({});
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('Informe o CEP ou o bairro');
  });

  it('rejeita CEP inválido', () => {
    const r = quoteQuerySchema.safeParse({ cep: '123' });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('CEP deve ter 8 dígitos');
  });

  it('rejeita bairro vazio quando é o único campo', () => {
    expect(quoteQuerySchema.safeParse({ neighborhood: '' }).success).toBe(
      false,
    );
  });
});
