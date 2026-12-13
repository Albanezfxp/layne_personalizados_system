import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: vi.fn(async () => 'https://r2.test/assinada'),
}));

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { loadStorageEnv } from '../../config/storage.config.js';
import { settingsMock } from '../settings/settings.test-helpers.js';
import { StorageService } from './storage.service.js';

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MB60 = 60 * 1024 * 1024;

function setup(ajustes: Parameters<typeof settingsMock>[0] = {}) {
  const s3 = { send: vi.fn().mockResolvedValue({}) };
  const service = new StorageService(
    s3 as never,
    'bucket-teste',
    settingsMock(ajustes) as never,
  );
  return { service, s3 };
}

const base = {
  pedidoId: 'ped_123',
  nomeArquivo: '../../etc/passwd.png',
  contentType: 'image/png',
  tamanho: 1024,
};

function ultimaAssinatura() {
  const [, cmd, opts] = vi.mocked(getSignedUrl).mock.calls[0] as unknown as [
    unknown,
    { input: Record<string, unknown> },
    { expiresIn: number },
  ];
  return { cmd, opts };
}

describe('StorageService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    vi.mocked(getSignedUrl).mockClear();
    ctx = setup();
  });

  describe('gerarUrlUpload', () => {
    it('gera chave artes/{pedidoId}/{uuid}.{ext} sem usar o nome do cliente', async () => {
      const res = await ctx.service.gerarUrlUpload(base);
      expect(res.chave).toMatch(new RegExp(`^artes/ped_123/${UUID}\\.png$`));
      expect(res.chave).not.toContain('passwd');
      expect(res.url).toBe('https://r2.test/assinada');
    });

    it.each([
      ['image/png', 'png'],
      ['image/jpeg', 'jpg'],
      ['image/webp', 'webp'],
      ['image/svg+xml', 'svg'],
      ['application/pdf', 'pdf'],
    ])('aceita %s como .%s', async (contentType, ext) => {
      const res = await ctx.service.gerarUrlUpload({ ...base, contentType });
      expect(res.chave.endsWith(`.${ext}`)).toBe(true);
    });

    it('assina PUT com expiração de 10 min, bucket, chave e tipo', async () => {
      const antes = Date.now();
      const res = await ctx.service.gerarUrlUpload(base);
      const { cmd, opts } = ultimaAssinatura();
      expect(opts).toEqual({ expiresIn: 600 });
      expect(cmd.input).toMatchObject({
        Bucket: 'bucket-teste',
        Key: res.chave,
        ContentType: 'image/png',
        ContentLength: 1024,
      });
      expect(res.expiraEm.getTime()).toBeGreaterThanOrEqual(antes + 600_000);
      expect(res.expiraEm.getTime()).toBeLessThanOrEqual(Date.now() + 600_000);
    });

    it('gera chaves diferentes a cada chamada', async () => {
      const a = await ctx.service.gerarUrlUpload(base);
      const b = await ctx.service.gerarUrlUpload(base);
      expect(a.chave).not.toBe(b.chave);
    });

    it('rejeita tipo não suportado', async () => {
      await expect(
        ctx.service.gerarUrlUpload({ ...base, contentType: 'text/html' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        ctx.service.gerarUrlUpload({ ...base, contentType: 'toString' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getSignedUrl).not.toHaveBeenCalled();
    });

    it('rejeita arquivo acima de 60 MB e aceita exatamente 60 MB', async () => {
      await expect(
        ctx.service.gerarUrlUpload({ ...base, tamanho: MB60 + 1 }),
      ).rejects.toThrow(/limite de 60 MB/);
      await expect(
        ctx.service.gerarUrlUpload({ ...base, tamanho: MB60 }),
      ).resolves.toBeDefined();
    });

    it.each([0, -1, 1.5, Number.NaN])(
      'rejeita tamanho inválido %s',
      async (t) => {
        await expect(
          ctx.service.gerarUrlUpload({ ...base, tamanho: t }),
        ).rejects.toBeInstanceOf(BadRequestException);
      },
    );

    it('rejeita pedidoId com path traversal', async () => {
      await expect(
        ctx.service.gerarUrlUpload({ ...base, pedidoId: '../outro' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('gerarUrlDownload', () => {
    const chave = 'artes/ped_123/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png';

    it('assina GET com expiração de 5 min', async () => {
      const res = await ctx.service.gerarUrlDownload(chave);
      const { cmd, opts } = ultimaAssinatura();
      expect(opts).toEqual({ expiresIn: 300 });
      expect(cmd.input).toMatchObject({ Bucket: 'bucket-teste', Key: chave });
      expect(res.url).toBe('https://r2.test/assinada');
      expect(res.expiraEm.getTime()).toBeGreaterThan(Date.now() + 290_000);
    });

    it('rejeita chave fora do padrão', async () => {
      await expect(
        ctx.service.gerarUrlDownload('artes/../segredo.png'),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        ctx.service.gerarUrlDownload('outra/pasta/x.png'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('gerarUrlPreview', () => {
    const chave = 'artes/ped_123/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.webp';
    const inicio = Date.parse('2026-11-28T12:00:00.000Z');

    it('assina com a data do início da janela, 15 min e cache privado', async () => {
      const res = await ctx.service.gerarUrlPreview(chave, inicio + 61_500);
      const { cmd, opts } = ultimaAssinatura();
      expect(opts).toEqual({
        expiresIn: 900,
        signingDate: new Date(inicio),
      });
      expect(cmd.input).toEqual({
        Bucket: 'bucket-teste',
        Key: chave,
        ResponseCacheControl: 'private, max-age=900, immutable',
      });
      expect(res.expiraEm).toEqual(new Date(inicio + 900_000));
      expect(res.validaPorSegundos).toBe(838);
    });

    it('sempre resta mais de 5 min', async () => {
      const res = await ctx.service.gerarUrlPreview(chave, inicio + 599_999);
      expect(res.validaPorSegundos).toBe(300);
      expect(res.expiraEm.getTime() - (inicio + 599_999)).toBeGreaterThan(
        300_000,
      );
    });

    it('o download não ganha cache nem data arredondada', async () => {
      await ctx.service.gerarUrlDownload(chave);
      const { cmd, opts } = ultimaAssinatura();
      expect(opts).toEqual({ expiresIn: 300 });
      expect(cmd.input).not.toHaveProperty('ResponseCacheControl');
    });

    it('rejeita chave fora do padrão', async () => {
      await expect(
        ctx.service.gerarUrlPreview('rascunhos/x.png'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(getSignedUrl).not.toHaveBeenCalled();
    });
  });

  describe('gerarUrlRascunho', () => {
    it('gera chave rascunhos/{uuid}.png e assina PUT', async () => {
      const res = await ctx.service.gerarUrlRascunho({
        contentType: 'image/png',
        tamanho: 2048,
      });
      expect(res.chave).toMatch(new RegExp(`^rascunhos/${UUID}\\.png$`));
      const { cmd } = ultimaAssinatura();
      expect(cmd.input).toMatchObject({
        ContentType: 'image/png',
        ContentLength: 2048,
      });
    });

    it('rejeita PDF e arquivo acima de 60 MB', async () => {
      await expect(
        ctx.service.gerarUrlRascunho({
          contentType: 'application/pdf',
          tamanho: 1,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        ctx.service.gerarUrlRascunho({
          contentType: 'image/png',
          tamanho: MB60 + 1,
        }),
      ).rejects.toThrow(/limite de 60 MB/);
    });
  });

  describe('promoverRascunho', () => {
    const rasc = 'rascunhos/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png';

    it('aceita preview em WebP, do upload à promoção', async () => {
      const { chave } = await ctx.service.gerarUrlRascunho({
        contentType: 'image/webp',
        tamanho: 10,
      });
      expect(chave).toMatch(new RegExp(`^rascunhos/${UUID}\\.webp$`));
      ctx.s3.send
        .mockResolvedValueOnce({ ContentType: 'image/webp', ContentLength: 10 })
        .mockResolvedValue({});
      const res = await ctx.service.promoverRascunho(chave, 'ped_1');
      expect(res.chave).toMatch(new RegExp(`^artes/ped_1/${UUID}\\.webp$`));
    });

    it('copia para artes/{pedidoId}/, apaga o rascunho e devolve tipo/tamanho reais', async () => {
      ctx.s3.send
        .mockResolvedValueOnce({ ContentType: 'image/png', ContentLength: 999 })
        .mockResolvedValue({});
      const res = await ctx.service.promoverRascunho(rasc, 'ped_1');
      expect(res.chave).toMatch(new RegExp(`^artes/ped_1/${UUID}\\.png$`));
      expect(res.tamanho).toBe(999);
      const nomes = ctx.s3.send.mock.calls.map(
        (c) => (c[0] as { constructor: { name: string } }).constructor.name,
      );
      expect(nomes).toEqual([
        'HeadObjectCommand',
        'CopyObjectCommand',
        'DeleteObjectCommand',
      ]);
    });

    it('rascunho expirado (404) vira erro 400 claro', async () => {
      ctx.s3.send.mockRejectedValue({ name: 'NotFound' });
      await expect(ctx.service.promoverRascunho(rasc, 'ped_1')).rejects.toThrow(
        /expirou/,
      );
    });

    it('rejeita chave fora do prefixo rascunhos/', async () => {
      await expect(
        ctx.service.promoverRascunho(
          'artes/p/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png',
          'ped_1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(ctx.s3.send).not.toHaveBeenCalled();
    });
  });

  describe('remover', () => {
    it('envia DeleteObject para o bucket e chave', async () => {
      const chave = 'artes/ped_123/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.pdf';
      await ctx.service.remover(chave);
      const cmd = ctx.s3.send.mock.calls[0]![0] as {
        input: Record<string, unknown>;
      };
      expect(cmd.input).toEqual({ Bucket: 'bucket-teste', Key: chave });
    });

    it('rejeita chave inválida sem chamar o S3', async () => {
      await expect(ctx.service.remover('../x')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(ctx.s3.send).not.toHaveBeenCalled();
    });

    it('propaga erro do S3', async () => {
      ctx.s3.send.mockRejectedValue(new Error('falha r2'));
      await expect(
        ctx.service.remover(
          'artes/p1/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.png',
        ),
      ).rejects.toThrow('falha r2');
    });
  });
});

describe('StorageService: regras salvas no painel', () => {
  it('usa o tamanho máximo da loja quando é menor que o teto', async () => {
    const { service } = setup({ maxArtSizeMb: 10 });
    await expect(
      service.gerarUrlUpload({ ...base, tamanho: 11 * 1024 * 1024 }),
    ).rejects.toThrow(/limite de 10 MB/);
    await expect(
      service.gerarUrlUpload({ ...base, tamanho: 10 * 1024 * 1024 }),
    ).resolves.toBeDefined();
  });

  it('o teto fixo de 60 MB vale mesmo se a configuração vier maior', async () => {
    const { service } = setup({ maxArtSizeMb: 500 });
    await expect(
      service.gerarUrlUpload({ ...base, tamanho: MB60 + 1 }),
    ).rejects.toThrow(/limite de 60 MB/);
  });

  it('recusa formato desligado, na arte e no rascunho', async () => {
    const { service } = setup({ acceptedArtTypes: ['pdf'] });
    await expect(service.gerarUrlUpload(base)).rejects.toThrow(
      /não aceita arquivos PNG/,
    );
    await expect(
      service.gerarUrlRascunho({ contentType: 'image/png', tamanho: 1024 }),
    ).rejects.toThrow(/não aceita arquivos PNG/);
  });
});

describe('loadStorageEnv', () => {
  const ok = {
    R2_ENDPOINT: 'https://conta.r2.cloudflarestorage.com',
    R2_ACCESS_KEY_ID: 'k',
    R2_SECRET_ACCESS_KEY: 's',
    R2_BUCKET: 'b',
  };
  it('retorna a config válida', () => {
    expect(loadStorageEnv(ok)).toEqual(ok);
  });
  it('descarta o nome do bucket colado no fim do endpoint', () => {
    const env = loadStorageEnv({
      ...ok,
      R2_ENDPOINT: ok.R2_ENDPOINT + '/b',
    });
    expect(env.R2_ENDPOINT).toBe(ok.R2_ENDPOINT);
  });
  it('falha citando a variável ausente', () => {
    expect(() => loadStorageEnv({ ...ok, R2_BUCKET: undefined })).toThrow(
      /R2_BUCKET/,
    );
    expect(() => loadStorageEnv({})).toThrow(/R2_ENDPOINT/);
  });
});
