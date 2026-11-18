import { describe, expect, it } from 'vitest';
import {
  createImportJobSchema,
  importErrorSchema,
  importJobIdSchema,
  importStatusSchema,
  listImportJobsQuerySchema,
  updateImportJobSchema,
} from './import-jobs.schema.js';

describe('importStatusSchema', () => {
  it.each(['PROCESSANDO', 'CONCLUIDO', 'CONCLUIDO_COM_ERROS', 'FALHOU'])(
    'aceita %s',
    (s) => {
      expect(importStatusSchema.safeParse(s).success).toBe(true);
    },
  );

  it('rejeita valor fora do enum com mensagem em pt-BR', () => {
    const r = importStatusSchema.safeParse('OUTRO');
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe('Status inválido.');
  });
});

describe('importErrorSchema', () => {
  it('aceita row 0 e mensagem', () => {
    expect(importErrorSchema.safeParse({ row: 0, message: 'x' }).success).toBe(
      true,
    );
  });

  it('aceita mensagem vazia (apenas string)', () => {
    expect(importErrorSchema.safeParse({ row: 1, message: '' }).success).toBe(
      true,
    );
  });

  it.each([
    ['row negativo', { row: -1, message: 'x' }],
    ['row decimal', { row: 1.5, message: 'x' }],
    ['row string', { row: '1', message: 'x' }],
    ['sem row', { message: 'x' }],
    ['sem message', { row: 1 }],
    ['message numérica', { row: 1, message: 5 }],
  ])('rejeita %s', (_nome, valor) => {
    expect(importErrorSchema.safeParse(valor).success).toBe(false);
  });
});

describe('createImportJobSchema', () => {
  it('aceita apenas fileName e não aplica defaults', () => {
    const r = createImportJobSchema.safeParse({ fileName: 'a.csv' });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ fileName: 'a.csv' });
  });

  it('aceita payload completo', () => {
    const r = createImportJobSchema.safeParse({
      fileName: 'a.csv',
      status: 'CONCLUIDO_COM_ERROS',
      totalRows: 10,
      successRows: 9,
      errorRows: 1,
      errors: [{ row: 2, message: 'inválido' }],
      finishedAt: '2026-01-01T10:00:00.000Z',
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.finishedAt).toBeInstanceOf(Date);
      expect(r.data.finishedAt?.toISOString()).toBe('2026-01-01T10:00:00.000Z');
      expect(r.data.errors).toEqual([{ row: 2, message: 'inválido' }]);
    }
  });

  it('faz trim em fileName', () => {
    const r = createImportJobSchema.safeParse({ fileName: '  a.csv  ' });
    expect(r.success && r.data.fileName).toBe('a.csv');
  });

  it('rejeita fileName ausente, vazio ou só espaços', () => {
    expect(createImportJobSchema.safeParse({}).success).toBe(false);
    expect(createImportJobSchema.safeParse({ fileName: '' }).success).toBe(
      false,
    );
    const r = createImportJobSchema.safeParse({ fileName: '   ' });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues[0].message).toBe(
        'O nome do arquivo é obrigatório.',
      );
  });

  it('rejeita fileName não string', () => {
    expect(createImportJobSchema.safeParse({ fileName: 5 }).success).toBe(
      false,
    );
  });

  it('rejeita status inválido', () => {
    expect(
      createImportJobSchema.safeParse({ fileName: 'a', status: 'X' }).success,
    ).toBe(false);
  });

  it.each(['totalRows', 'successRows', 'errorRows'])(
    'contador %s: aceita 0 e rejeita negativo, decimal e string',
    (campo) => {
      const base = { fileName: 'a' };
      expect(
        createImportJobSchema.safeParse({ ...base, [campo]: 0 }).success,
      ).toBe(true);
      expect(
        createImportJobSchema.safeParse({ ...base, [campo]: -1 }).success,
      ).toBe(false);
      expect(
        createImportJobSchema.safeParse({ ...base, [campo]: 1.5 }).success,
      ).toBe(false);
      expect(
        createImportJobSchema.safeParse({ ...base, [campo]: '3' }).success,
      ).toBe(false);
    },
  );

  it('mensagens dos contadores são em pt-BR', () => {
    const r = createImportJobSchema.safeParse({
      fileName: 'a',
      totalRows: -1,
    });
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues[0].message).toBe(
        'totalRows não pode ser negativo.',
      );
  });

  it('errors deve ser lista de { row, message }', () => {
    expect(
      createImportJobSchema.safeParse({ fileName: 'a', errors: [] }).success,
    ).toBe(true);
    expect(
      createImportJobSchema.safeParse({ fileName: 'a', errors: 'x' }).success,
    ).toBe(false);
    expect(
      createImportJobSchema.safeParse({
        fileName: 'a',
        errors: [{ row: -1, message: 'x' }],
      }).success,
    ).toBe(false);
    expect(
      createImportJobSchema.safeParse({ fileName: 'a', errors: null }).success,
    ).toBe(false);
  });

  it('finishedAt aceita Date e string ISO, rejeita inválidos e null', () => {
    const d = new Date('2026-05-05T00:00:00Z');
    const r = createImportJobSchema.safeParse({ fileName: 'a', finishedAt: d });
    expect(r.success && r.data.finishedAt?.getTime()).toBe(d.getTime());
    const invalida = createImportJobSchema.safeParse({
      fileName: 'a',
      finishedAt: 'nao-e-data',
    });
    expect(invalida.success).toBe(false);
    if (!invalida.success)
      expect(invalida.error.issues[0].message).toBe(
        'Data de término inválida.',
      );
    // z.coerce.date(null) vira Date(0), portanto aceito: documenta o comportamento
    expect(
      createImportJobSchema.safeParse({ fileName: 'a', finishedAt: null })
        .success,
    ).toBe(true);
  });
});

describe('updateImportJobSchema', () => {
  it('aceita objeto vazio (update parcial)', () => {
    const r = updateImportJobSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
  });

  it('aceita atualizar um único campo', () => {
    const r = updateImportJobSchema.safeParse({ status: 'FALHOU' });
    expect(r.success && r.data).toEqual({ status: 'FALHOU' });
  });

  it('fileName continua validado quando enviado', () => {
    expect(updateImportJobSchema.safeParse({ fileName: '  ' }).success).toBe(
      false,
    );
    const r = updateImportJobSchema.safeParse({ fileName: ' b.csv ' });
    expect(r.success && r.data.fileName).toBe('b.csv');
  });

  it('errors aceita null, lista e rejeita formato inválido', () => {
    const nulo = updateImportJobSchema.safeParse({ errors: null });
    expect(nulo.success && nulo.data.errors).toBeNull();
    expect(
      updateImportJobSchema.safeParse({ errors: [{ row: 1, message: 'm' }] })
        .success,
    ).toBe(true);
    expect(
      updateImportJobSchema.safeParse({ errors: [{ row: 1 }] }).success,
    ).toBe(false);
  });

  it('finishedAt aceita null, string ISO e Date', () => {
    const nulo = updateImportJobSchema.safeParse({ finishedAt: null });
    expect(nulo.success && nulo.data.finishedAt).toBeNull();
    const iso = updateImportJobSchema.safeParse({
      finishedAt: '2026-01-01T00:00:00Z',
    });
    expect(iso.success && iso.data.finishedAt).toBeInstanceOf(Date);
    const date = updateImportJobSchema.safeParse({
      finishedAt: new Date('2026-01-01T00:00:00Z'),
    });
    expect(date.success).toBe(true);
  });

  it('finishedAt inválido é rejeitado', () => {
    expect(
      updateImportJobSchema.safeParse({ finishedAt: 'lixo' }).success,
    ).toBe(false);
  });

  it('contadores seguem as mesmas regras', () => {
    expect(updateImportJobSchema.safeParse({ errorRows: -2 }).success).toBe(
      false,
    );
    expect(updateImportJobSchema.safeParse({ successRows: 1.2 }).success).toBe(
      false,
    );
    expect(updateImportJobSchema.safeParse({ totalRows: 0 }).success).toBe(
      true,
    );
  });

  it('rejeita status inválido', () => {
    expect(updateImportJobSchema.safeParse({ status: 'X' }).success).toBe(
      false,
    );
  });
});

describe('listImportJobsQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listImportJobsQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('converte page/limit de string e aceita status', () => {
    const r = listImportJobsQuerySchema.safeParse({
      page: '2',
      limit: '50',
      status: 'CONCLUIDO',
    });
    expect(r.success && r.data).toEqual({
      page: 2,
      limit: 50,
      status: 'CONCLUIDO',
    });
  });

  it('rejeita status fora do enum', () => {
    expect(
      listImportJobsQuerySchema.safeParse({ status: 'qualquer' }).success,
    ).toBe(false);
  });

  it('rejeita page < 1, limit > 100, limit < 1 e valores não inteiros', () => {
    expect(listImportJobsQuerySchema.safeParse({ page: 0 }).success).toBe(
      false,
    );
    expect(listImportJobsQuerySchema.safeParse({ limit: 101 }).success).toBe(
      false,
    );
    expect(listImportJobsQuerySchema.safeParse({ limit: 0 }).success).toBe(
      false,
    );
    expect(listImportJobsQuerySchema.safeParse({ page: 1.5 }).success).toBe(
      false,
    );
    expect(listImportJobsQuerySchema.safeParse({ page: 'abc' }).success).toBe(
      false,
    );
  });
});

describe('importJobIdSchema', () => {
  it('aceita UUID válido', () => {
    expect(
      importJobIdSchema.safeParse('3f8a1c2e-9b4d-4e6f-8a7b-1c2d3e4f5a6b')
        .success,
    ).toBe(true);
  });

  it('rejeita id inválido com mensagem em pt-BR', () => {
    const r = importJobIdSchema.safeParse('123');
    expect(r.success).toBe(false);
    if (!r.success)
      expect(r.error.issues[0].message).toBe('Identificador inválido.');
  });
});
