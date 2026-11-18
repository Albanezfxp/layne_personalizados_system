import { describe, expect, it } from 'vitest';
import {
  createCustomerSchema,
  customerIdSchema,
  listCustomersQuerySchema,
  updateCustomerSchema,
} from './customers.schema.js';

const valid = {
  name: 'Maria Silva',
  email: 'maria@exemplo.com',
  whatsapp: '11988887777',
};

describe('createCustomerSchema', () => {
  it('aceita dados válidos', () => {
    const r = createCustomerSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual(valid);
  });

  it('aplica trim no nome', () => {
    const r = createCustomerSchema.safeParse({ ...valid, name: '  Maria  ' });
    expect(r.success && r.data.name).toBe('Maria');
  });

  it('rejeita nome curto (após trim) e muito longo', () => {
    expect(
      createCustomerSchema.safeParse({ ...valid, name: ' a ' }).success,
    ).toBe(false);
    expect(
      createCustomerSchema.safeParse({ ...valid, name: 'a'.repeat(121) })
        .success,
    ).toBe(false);
    expect(
      createCustomerSchema.safeParse({ ...valid, name: 'a'.repeat(120) })
        .success,
    ).toBe(true);
  });

  it('exige os campos obrigatórios', () => {
    const r = createCustomerSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path[0]);
      expect(paths).toEqual(
        expect.arrayContaining(['name', 'email', 'whatsapp']),
      );
    }
  });

  describe('e-mail', () => {
    it('faz trim e converte para minúsculas', () => {
      const r = createCustomerSchema.safeParse({
        ...valid,
        email: '  Maria@Exemplo.COM ',
      });
      expect(r.success && r.data.email).toBe('maria@exemplo.com');
    });

    it('rejeita e-mail inválido', () => {
      for (const email of ['abc', 'a@', '@b.com', '', '   ']) {
        expect(
          createCustomerSchema.safeParse({ ...valid, email }).success,
        ).toBe(false);
      }
    });

    it('rejeita tipo não string', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, email: 123 }).success,
      ).toBe(false);
    });
  });

  describe('WhatsApp', () => {
    it('normaliza para somente dígitos', () => {
      const cases: Record<string, string> = {
        '(11) 98888-7777': '11988887777',
        '+55 11 98888-7777': '5511988887777',
        '11 8888-7777': '1188887777',
        '11.98888.7777': '11988887777',
      };
      for (const [input, expected] of Object.entries(cases)) {
        const r = createCustomerSchema.safeParse({ ...valid, whatsapp: input });
        expect(r.success).toBe(true);
        if (r.success) expect(r.data.whatsapp).toBe(expected);
      }
    });

    it('aceita limites de 10 e 13 dígitos', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '1'.repeat(10) })
          .success,
      ).toBe(true);
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '1'.repeat(13) })
          .success,
      ).toBe(true);
    });

    it('rejeita menos de 10 e mais de 13 dígitos', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '1'.repeat(9) })
          .success,
      ).toBe(false);
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '1'.repeat(14) })
          .success,
      ).toBe(false);
    });

    it('rejeita texto sem dígitos e string vazia', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: 'abc' }).success,
      ).toBe(false);
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '' }).success,
      ).toBe(false);
    });

    it('conta apenas dígitos (máscara não conta para o mínimo)', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: '(11) 9888-77' })
          .success,
      ).toBe(false);
    });

    it('rejeita tipo não string', () => {
      expect(
        createCustomerSchema.safeParse({ ...valid, whatsapp: 11988887777 })
          .success,
      ).toBe(false);
    });
  });
});

describe('updateCustomerSchema', () => {
  it('aceita objeto vazio (tudo opcional)', () => {
    const r = updateCustomerSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
  });

  it('aceita atualização parcial e mantém as normalizações', () => {
    const r = updateCustomerSchema.safeParse({
      email: ' NOVO@Exemplo.com ',
      whatsapp: '(21) 97777-6666',
    });
    expect(r.success).toBe(true);
    if (r.success)
      expect(r.data).toEqual({
        email: 'novo@exemplo.com',
        whatsapp: '21977776666',
      });
  });

  it('não preenche campos ausentes', () => {
    const r = updateCustomerSchema.safeParse({ name: 'Joana' });
    expect(r.success && r.data).toEqual({ name: 'Joana' });
  });

  it('continua validando os campos enviados', () => {
    expect(updateCustomerSchema.safeParse({ name: 'a' }).success).toBe(false);
    expect(updateCustomerSchema.safeParse({ email: 'x' }).success).toBe(false);
    expect(updateCustomerSchema.safeParse({ whatsapp: '123' }).success).toBe(
      false,
    );
  });
});

describe('listCustomersQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listCustomersQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit de string para número', () => {
    const r = listCustomersQuerySchema.safeParse({ page: '3', limit: '50' });
    expect(r.success && r.data).toMatchObject({ page: 3, limit: 50 });
  });

  it('rejeita page/limit fora dos limites', () => {
    expect(listCustomersQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
    expect(listCustomersQuerySchema.safeParse({ limit: '0' }).success).toBe(
      false,
    );
    expect(listCustomersQuerySchema.safeParse({ limit: '101' }).success).toBe(
      false,
    );
    expect(listCustomersQuerySchema.safeParse({ page: '1.5' }).success).toBe(
      false,
    );
    expect(listCustomersQuerySchema.safeParse({ page: 'abc' }).success).toBe(
      false,
    );
  });

  it('aplica trim em q e permite omiti-lo', () => {
    const r = listCustomersQuerySchema.safeParse({ q: '  maria ' });
    expect(r.success && r.data.q).toBe('maria');
    const r2 = listCustomersQuerySchema.safeParse({});
    expect(r2.success && r2.data.q).toBeUndefined();
  });
});

describe('customerIdSchema', () => {
  it('aceita id e faz trim', () => {
    const r = customerIdSchema.safeParse('  abc ');
    expect(r.success && r.data).toBe('abc');
  });

  it('rejeita vazio e só espaços', () => {
    expect(customerIdSchema.safeParse('').success).toBe(false);
    expect(customerIdSchema.safeParse('   ').success).toBe(false);
  });
});
