import { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { settingsMock } from '../settings/settings.test-helpers.js';
import { StorageService } from './storage.service.js';

/** Assinatura real do SDK com credenciais falsas: é só cálculo local, nada sai pela rede. */
const service = new StorageService(
  new S3Client({
    region: 'auto',
    endpoint: 'https://conta-falsa.r2.cloudflarestorage.com',
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: { accessKeyId: 'chave-falsa', secretAccessKey: 'segredo-falso' },
  }),
  'bucket-teste',
  settingsMock() as never,
);

const chave = 'artes/ped_123/0b9f6d3e-5c1a-4a8e-9b7d-2f1c3d4e5f60.webp';
const inicio = Date.parse('2026-11-28T12:00:00.000Z');
const url = async (depois: number, k = chave) =>
  (await service.gerarUrlPreview(k, inicio + depois)).url;

describe('URL assinada do preview (SDK real)', () => {
  it('é idêntica durante a janela e muda na seguinte', async () => {
    const primeira = await url(0);
    expect(await url(1_000)).toBe(primeira);
    expect(await url(599_999)).toBe(primeira);
    expect(await url(600_000)).not.toBe(primeira);
    expect(await url(0, chave.replace('0b9f', '1b9f'))).not.toBe(primeira);
  });

  it('leva a data arredondada, a validade e o Cache-Control na assinatura', async () => {
    const q = new URL(await url(300_000)).searchParams;
    expect(q.get('X-Amz-Date')).toBe('20261128T120000Z');
    expect(q.get('X-Amz-Expires')).toBe('900');
    expect(q.get('response-cache-control')).toBe(
      'private, max-age=900, immutable',
    );
  });

  it('o download da arte não pede cache e vale 5 min', async () => {
    const q = new URL((await service.gerarUrlDownload(chave)).url).searchParams;
    expect(q.get('X-Amz-Expires')).toBe('300');
    expect(q.has('response-cache-control')).toBe(false);
  });
});
