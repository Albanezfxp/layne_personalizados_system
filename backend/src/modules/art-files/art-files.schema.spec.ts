import { describe, expect, it } from 'vitest';
import {
  ART_FILE_MIME_TYPES,
  ART_FILE_TYPES,
  createArtFileSchema,
  createFromRascunhoSchema,
  idParamSchema,
  listArtFilesQuerySchema,
  updateArtFileSchema,
} from './art-files.schema.js';

const valid = {
  customizationId: 'c1',
  type: 'ORIGINAL',
  storagePath: 'art/c1/original.png',
  mimeType: 'image/png',
  sizeBytes: 1024,
};

describe('createArtFileSchema', () => {
  it('aceita um payload mínimo válido', () => {
    const r = createArtFileSchema.safeParse(valid);
    expect(r.success).toBe(true);
  });

  it('aceita width/height válidos, null ou ausentes', () => {
    expect(
      createArtFileSchema.safeParse({ ...valid, width: 10, height: 20 })
        .success,
    ).toBe(true);
    expect(
      createArtFileSchema.safeParse({ ...valid, width: null, height: null })
        .success,
    ).toBe(true);
    const r = createArtFileSchema.safeParse(valid);
    expect(r.success && r.data.width).toBeUndefined();
  });

  it.each(ART_FILE_TYPES)('aceita o tipo %s', (type) => {
    expect(createArtFileSchema.safeParse({ ...valid, type }).success).toBe(
      true,
    );
  });

  it('rejeita tipo inválido', () => {
    expect(
      createArtFileSchema.safeParse({ ...valid, type: 'OUTRO' }).success,
    ).toBe(false);
  });

  it('rejeita customizationId vazio ou ausente', () => {
    expect(
      createArtFileSchema.safeParse({ ...valid, customizationId: '' }).success,
    ).toBe(false);
    const { customizationId: _omit, ...rest } = valid;
    expect(createArtFileSchema.safeParse(rest).success).toBe(false);
  });

  describe('mimeType', () => {
    it.each(ART_FILE_MIME_TYPES)('aceita %s', (mimeType) => {
      expect(
        createArtFileSchema.safeParse({ ...valid, mimeType }).success,
      ).toBe(true);
    });

    it.each([
      'image/gif',
      'text/html',
      'application/javascript',
      'image/PNG',
      'image/svg',
      '',
    ])('rejeita %j', (mimeType) => {
      expect(
        createArtFileSchema.safeParse({ ...valid, mimeType }).success,
      ).toBe(false);
    });
  });

  describe('sizeBytes', () => {
    it.each([0, -1, 1.5, '10', null, NaN])('rejeita %j', (sizeBytes) => {
      expect(
        createArtFileSchema.safeParse({ ...valid, sizeBytes }).success,
      ).toBe(false);
    });

    it('aceita inteiro positivo', () => {
      expect(
        createArtFileSchema.safeParse({ ...valid, sizeBytes: 1 }).success,
      ).toBe(true);
    });
  });

  describe.each(['width', 'height'] as const)('%s', (field) => {
    it.each([0, -5, 1.5, '10'])('rejeita %j', (value) => {
      expect(
        createArtFileSchema.safeParse({ ...valid, [field]: value }).success,
      ).toBe(false);
    });
  });

  describe('storagePath', () => {
    it('aceita caminhos relativos seguros', () => {
      for (const storagePath of [
        'a.png',
        'art/c1/final-hd.pdf',
        'a/b/c/d.svg',
        'arquivo.v2.png',
      ]) {
        expect(
          createArtFileSchema.safeParse({ ...valid, storagePath }).success,
        ).toBe(true);
      }
    });

    it('aplica trim no caminho', () => {
      const r = createArtFileSchema.safeParse({
        ...valid,
        storagePath: '  art/a.png  ',
      });
      expect(r.success && r.data.storagePath).toBe('art/a.png');
    });

    it.each([
      ['vazio', ''],
      ['só espaços', '   '],
      ['path traversal no início', '../etc/passwd'],
      ['path traversal no meio', 'art/../../etc/passwd'],
      ['path traversal no fim', 'art/..'],
      ['pontos duplos em nome', 'arquivo..png'],
      ['barra inicial', '/etc/passwd'],
      ['barra invertida inicial', '\\windows\\system32'],
      ['letra de drive maiúscula', 'C:/windows/a.png'],
      ['letra de drive minúscula', 'c:a.png'],
      ['barra invertida no meio', 'art\\a.png'],
      ['byte NUL', 'art/a.png\0.exe'],
      ['NUL no início', '\0a.png'],
    ])('rejeita %s', (_nome, storagePath) => {
      expect(
        createArtFileSchema.safeParse({ ...valid, storagePath }).success,
      ).toBe(false);
    });

    it('rejeita caminho com mais de 1024 caracteres', () => {
      expect(
        createArtFileSchema.safeParse({
          ...valid,
          storagePath: 'a'.repeat(1025),
        }).success,
      ).toBe(false);
      expect(
        createArtFileSchema.safeParse({
          ...valid,
          storagePath: 'a'.repeat(1024),
        }).success,
      ).toBe(true);
    });

    it('rejeita tipo não string', () => {
      expect(
        createArtFileSchema.safeParse({ ...valid, storagePath: 123 }).success,
      ).toBe(false);
    });
  });
});

describe('updateArtFileSchema', () => {
  it('aceita objeto vazio (update parcial)', () => {
    const r = updateArtFileSchema.safeParse({});
    expect(r.success && r.data).toEqual({});
  });

  it('aceita apenas alguns campos', () => {
    expect(
      updateArtFileSchema.safeParse({ width: 10, type: 'PREVIEW' }).success,
    ).toBe(true);
  });

  it('mantém as validações dos campos informados', () => {
    expect(updateArtFileSchema.safeParse({ storagePath: '../x' }).success).toBe(
      false,
    );
    expect(
      updateArtFileSchema.safeParse({ mimeType: 'image/gif' }).success,
    ).toBe(false);
    expect(updateArtFileSchema.safeParse({ sizeBytes: 0 }).success).toBe(false);
  });

  it('aceita width/height null', () => {
    expect(
      updateArtFileSchema.safeParse({ width: null, height: null }).success,
    ).toBe(true);
  });
});

describe('listArtFilesQuerySchema', () => {
  it('aplica defaults de paginação', () => {
    const r = listArtFilesQuerySchema.safeParse({});
    expect(r.success && r.data).toEqual({ page: 1, limit: 20 });
  });

  it('coage page/limit e aceita filtros', () => {
    const r = listArtFilesQuerySchema.safeParse({
      page: '2',
      limit: '5',
      customizationId: 'c1',
      type: 'FINAL_HD',
    });
    expect(r.success && r.data).toEqual({
      page: 2,
      limit: 5,
      customizationId: 'c1',
      type: 'FINAL_HD',
    });
  });

  it('rejeita type inválido, customizationId vazio e limit acima de 100', () => {
    expect(listArtFilesQuerySchema.safeParse({ type: 'X' }).success).toBe(
      false,
    );
    expect(
      listArtFilesQuerySchema.safeParse({ customizationId: '' }).success,
    ).toBe(false);
    expect(listArtFilesQuerySchema.safeParse({ limit: '101' }).success).toBe(
      false,
    );
  });
});

describe('idParamSchema', () => {
  it('aceita string não vazia e rejeita vazia', () => {
    expect(idParamSchema.safeParse('abc').success).toBe(true);
    expect(idParamSchema.safeParse('').success).toBe(false);
  });
});

describe('createFromRascunhoSchema', () => {
  const chave = (ext: string) =>
    `rascunhos/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.${ext}`;
  const valida = (type: string, ext: string) =>
    createFromRascunhoSchema.safeParse({
      customizationId: 'c1',
      type,
      chaveRascunho: chave(ext),
    }).success;

  it('aceita preview em WebP, PNG ou JPEG', () => {
    for (const ext of ['webp', 'png', 'jpg']) {
      expect(valida('PREVIEW', ext)).toBe(true);
    }
  });

  it('não aceita WebP na arte em alta nem nos originais', () => {
    expect(valida('FINAL_HD', 'webp')).toBe(false);
    expect(valida('ORIGINAL', 'webp')).toBe(false);
    expect(valida('FINAL_HD', 'png')).toBe(true);
  });
});
