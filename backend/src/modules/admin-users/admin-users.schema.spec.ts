import { describe, expect, it } from 'vitest';
import {
  createAdminUserSchema,
  idParamSchema,
  listAdminUsersQuerySchema,
  updateAdminUserSchema,
} from './admin-users.schema.js';

describe('createAdminUserSchema', () => {
  it('aceita e-mail e senha válidos', () => {
    const r = createAdminUserSchema.safeParse({
      email: 'admin@layne.com',
      password: '12345678',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({
        email: 'admin@layne.com',
        password: '12345678',
      });
    }
  });

  it('normaliza o e-mail (trim + lowercase)', () => {
    const r = createAdminUserSchema.safeParse({
      email: '  Admin@Layne.COM  ',
      password: '12345678',
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('admin@layne.com');
  });

  it('não altera a senha (sem trim)', () => {
    const r = createAdminUserSchema.safeParse({
      email: 'a@b.com',
      password: '  abcdefg  ',
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.password).toBe('  abcdefg  ');
  });

  it('rejeita e-mail inválido', () => {
    const r = createAdminUserSchema.safeParse({
      email: 'nao-e-email',
      password: '12345678',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('E-mail inválido');
    }
  });

  it('rejeita e-mail vazio, ausente ou não string', () => {
    for (const email of ['', '   ', undefined, null, 123]) {
      expect(
        createAdminUserSchema.safeParse({ email, password: '12345678' })
          .success,
      ).toBe(false);
    }
  });

  it('rejeita senha com menos de 8 caracteres', () => {
    const r = createAdminUserSchema.safeParse({
      email: 'a@b.com',
      password: '1234567',
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe(
        'A senha deve ter no mínimo 8 caracteres',
      );
    }
  });

  it('aceita senha com exatamente 8 caracteres', () => {
    expect(
      createAdminUserSchema.safeParse({
        email: 'a@b.com',
        password: '12345678',
      }).success,
    ).toBe(true);
  });

  it('rejeita senha nula ou não string', () => {
    for (const password of [null, 12345678]) {
      const r = createAdminUserSchema.safeParse({ email: 'a@b.com', password });
      expect(r.success).toBe(false);
    }
  });

  it('rejeita senha ausente', () => {
    const r = createAdminUserSchema.safeParse({ email: 'a@b.com' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0]?.message).toBe('Senha é obrigatória');
    }
  });

  it('ignora campos desconhecidos (não os inclui no resultado)', () => {
    const r = createAdminUserSchema.safeParse({
      email: 'a@b.com',
      password: '12345678',
      role: 'root',
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).not.toHaveProperty('role');
  });
});

describe('updateAdminUserSchema', () => {
  it('aceita objeto vazio', () => {
    const r = updateAdminUserSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
  });

  it('aceita apenas e-mail e o normaliza', () => {
    const r = updateAdminUserSchema.safeParse({ email: ' NOVO@Layne.com ' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ email: 'novo@layne.com' });
  });

  it('aceita apenas senha', () => {
    const r = updateAdminUserSchema.safeParse({ password: 'novasenha123' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ password: 'novasenha123' });
  });

  it('mantém as validações quando o campo é enviado', () => {
    expect(updateAdminUserSchema.safeParse({ email: 'x' }).success).toBe(false);
    expect(updateAdminUserSchema.safeParse({ password: 'curta' }).success).toBe(
      false,
    );
  });
});

describe('idParamSchema', () => {
  it('aceita string não vazia', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
  });

  it('rejeita string vazia com mensagem', () => {
    const r = idParamSchema.safeParse('');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe('ID inválido');
  });

  it('rejeita valores não string', () => {
    expect(idParamSchema.safeParse(undefined).success).toBe(false);
    expect(idParamSchema.safeParse(1).success).toBe(false);
  });
});

describe('listAdminUsersQuerySchema', () => {
  it('aplica defaults page=1 e limit=20', () => {
    const r = listAdminUsersQuerySchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte strings para número', () => {
    const r = listAdminUsersQuerySchema.safeParse({ page: '2', limit: '50' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ page: 2, limit: 50 });
  });

  it('rejeita page < 1, limit < 1 e limit > 100', () => {
    expect(listAdminUsersQuerySchema.safeParse({ page: 0 }).success).toBe(
      false,
    );
    expect(listAdminUsersQuerySchema.safeParse({ limit: 0 }).success).toBe(
      false,
    );
    expect(listAdminUsersQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
  });
});
