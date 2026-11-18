import { describe, expect, it } from 'vitest';
import {
  artApprovalStatusSchema,
  createArtApprovalSchema,
  idParamSchema,
  listArtApprovalsQuerySchema,
  respondArtApprovalSchema,
  updateArtApprovalSchema,
} from './art-approvals.schema.js';

describe('artApprovalStatusSchema', () => {
  it.each(['PENDENTE', 'APROVADA', 'AJUSTE_SOLICITADO'])('aceita %s', (s) => {
    expect(artApprovalStatusSchema.safeParse(s).success).toBe(true);
  });

  it('rejeita status inválido com mensagem em pt-BR', () => {
    const r = artApprovalStatusSchema.safeParse('OUTRO');
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toContain('Status inválido');
    }
  });
});

describe('createArtApprovalSchema', () => {
  it('aceita somente customizationId', () => {
    const r = createArtApprovalSchema.safeParse({ customizationId: 'c1' });
    expect(r.success).toBe(true);
  });

  it('aceita adminMessage texto, null e undefined', () => {
    expect(
      createArtApprovalSchema.safeParse({
        customizationId: 'c1',
        adminMessage: 'ok',
      }).success,
    ).toBe(true);
    expect(
      createArtApprovalSchema.safeParse({
        customizationId: 'c1',
        adminMessage: null,
      }).success,
    ).toBe(true);
  });

  it('faz trim da adminMessage', () => {
    const r = createArtApprovalSchema.parse({
      customizationId: 'c1',
      adminMessage: '  oi  ',
    });
    expect(r.adminMessage).toBe('oi');
  });

  it('rejeita customizationId ausente', () => {
    const r = createArtApprovalSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].path).toEqual(['customizationId']);
      expect(r.error.issues[0].message).toBe(
        'O campo customizationId é obrigatório.',
      );
    }
  });

  it('rejeita customizationId vazio ou não string', () => {
    expect(
      createArtApprovalSchema.safeParse({ customizationId: '' }).success,
    ).toBe(false);
    expect(
      createArtApprovalSchema.safeParse({ customizationId: 123 }).success,
    ).toBe(false);
  });

  it('rejeita adminMessage acima de 2000 caracteres', () => {
    const r = createArtApprovalSchema.safeParse({
      customizationId: 'c1',
      adminMessage: 'a'.repeat(2001),
    });
    expect(r.success).toBe(false);
    expect(
      createArtApprovalSchema.safeParse({
        customizationId: 'c1',
        adminMessage: 'a'.repeat(2000),
      }).success,
    ).toBe(true);
  });

  it('rejeita adminMessage que não é texto', () => {
    const r = createArtApprovalSchema.safeParse({
      customizationId: 'c1',
      adminMessage: 5,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].message).toBe('A mensagem deve ser um texto.');
    }
  });

  it('remove campos desconhecidos como status', () => {
    const r = createArtApprovalSchema.parse({
      customizationId: 'c1',
      status: 'APROVADA',
    });
    expect(r).not.toHaveProperty('status');
  });
});

describe('updateArtApprovalSchema', () => {
  it('aceita objeto vazio (update parcial)', () => {
    expect(updateArtApprovalSchema.parse({})).toEqual({});
  });

  it('aceita apenas adminMessage ou apenas customizationId', () => {
    expect(
      updateArtApprovalSchema.safeParse({ adminMessage: 'x' }).success,
    ).toBe(true);
    expect(
      updateArtApprovalSchema.safeParse({ customizationId: 'c2' }).success,
    ).toBe(true);
  });

  it('mantém validações dos campos informados', () => {
    expect(
      updateArtApprovalSchema.safeParse({ customizationId: '' }).success,
    ).toBe(false);
    expect(
      updateArtApprovalSchema.safeParse({ adminMessage: 'a'.repeat(2001) })
        .success,
    ).toBe(false);
  });

  it('descarta status e customerComment', () => {
    const r = updateArtApprovalSchema.parse({
      adminMessage: 'x',
      status: 'APROVADA',
      customerComment: 'y',
    });
    expect(r).toEqual({ adminMessage: 'x' });
  });
});

describe('respondArtApprovalSchema', () => {
  it('aprova sem comentário', () => {
    const r = respondArtApprovalSchema.safeParse({ status: 'APROVADA' });
    expect(r.success).toBe(true);
  });

  it('aprova com comentário null ou texto', () => {
    expect(
      respondArtApprovalSchema.safeParse({
        status: 'APROVADA',
        customerComment: null,
      }).success,
    ).toBe(true);
    expect(
      respondArtApprovalSchema.safeParse({
        status: 'APROVADA',
        customerComment: 'Ficou ótimo',
      }).success,
    ).toBe(true);
  });

  it('aprovação com comentário vazio é aceita', () => {
    expect(
      respondArtApprovalSchema.safeParse({
        status: 'APROVADA',
        customerComment: '',
      }).success,
    ).toBe(true);
  });

  it('ajuste com comentário é aceito e o comentário passa por trim', () => {
    const r = respondArtApprovalSchema.parse({
      status: 'AJUSTE_SOLICITADO',
      customerComment: '  Mudar a fonte  ',
    });
    expect(r.customerComment).toBe('Mudar a fonte');
  });

  it.each([
    ['ausente', {}],
    ['null', { customerComment: null }],
    ['vazio', { customerComment: '' }],
    ['só espaços', { customerComment: '   ' }],
  ])('ajuste com comentário %s é rejeitado', (_nome, extra) => {
    const r = respondArtApprovalSchema.safeParse({
      status: 'AJUSTE_SOLICITADO',
      ...extra,
    });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues[0].path).toEqual(['customerComment']);
      expect(r.error.issues[0].message).toBe(
        'Informe o comentário com o ajuste desejado.',
      );
    }
  });

  it('rejeita status PENDENTE ou inexistente', () => {
    for (const status of ['PENDENTE', 'X', undefined]) {
      const r = respondArtApprovalSchema.safeParse({ status });
      expect(r.success).toBe(false);
    }
    const r = respondArtApprovalSchema.safeParse({ status: 'PENDENTE' });
    if (!r.success) {
      expect(r.error.issues[0].message).toBe(
        'O status deve ser APROVADA ou AJUSTE_SOLICITADO.',
      );
    }
  });

  it('rejeita comentário acima de 2000 caracteres', () => {
    expect(
      respondArtApprovalSchema.safeParse({
        status: 'AJUSTE_SOLICITADO',
        customerComment: 'a'.repeat(2001),
      }).success,
    ).toBe(false);
  });

  it('rejeita comentário que não é texto', () => {
    expect(
      respondArtApprovalSchema.safeParse({
        status: 'APROVADA',
        customerComment: 10,
      }).success,
    ).toBe(false);
  });
});

describe('listArtApprovalsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    expect(listArtApprovalsQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
    });
  });

  it('converte page e limit de string e aceita filtros', () => {
    const r = listArtApprovalsQuerySchema.parse({
      page: '2',
      limit: '50',
      customizationId: 'c1',
      status: 'APROVADA',
    });
    expect(r).toEqual({
      page: 2,
      limit: 50,
      customizationId: 'c1',
      status: 'APROVADA',
    });
  });

  it('rejeita status inválido', () => {
    expect(listArtApprovalsQuerySchema.safeParse({ status: 'X' }).success).toBe(
      false,
    );
  });

  it('rejeita customizationId vazio', () => {
    expect(
      listArtApprovalsQuerySchema.safeParse({ customizationId: '' }).success,
    ).toBe(false);
  });

  it('rejeita page/limit fora dos limites', () => {
    expect(listArtApprovalsQuerySchema.safeParse({ page: '0' }).success).toBe(
      false,
    );
    expect(listArtApprovalsQuerySchema.safeParse({ limit: '0' }).success).toBe(
      false,
    );
    expect(
      listArtApprovalsQuerySchema.safeParse({ limit: '101' }).success,
    ).toBe(false);
    expect(listArtApprovalsQuerySchema.safeParse({ page: '1.5' }).success).toBe(
      false,
    );
  });
});

describe('idParamSchema', () => {
  it('aceita id não vazio', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
  });

  it('rejeita id vazio com mensagem', () => {
    const r = idParamSchema.safeParse('');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('ID inválido.');
  });
});
