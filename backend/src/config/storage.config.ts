import { S3Client } from '@aws-sdk/client-s3';
import { z } from 'zod';

const obrigatoria = (nome: string) =>
  z
    .string({ error: `${nome} é obrigatória.` })
    .trim()
    .min(1, `${nome} é obrigatória.`);

const storageEnvSchema = z.object({
  // Só a origem: o painel do R2 mostra o endereço com "/nome-do-bucket", que duplicaria o bucket.
  R2_ENDPOINT: obrigatoria('R2_ENDPOINT')
    .pipe(z.string().url('R2_ENDPOINT deve ser uma URL válida.'))
    .transform((url) => new URL(url).origin),
  R2_ACCESS_KEY_ID: obrigatoria('R2_ACCESS_KEY_ID'),
  R2_SECRET_ACCESS_KEY: obrigatoria('R2_SECRET_ACCESS_KEY'),
  R2_BUCKET: obrigatoria('R2_BUCKET'),
});

export type StorageEnv = z.infer<typeof storageEnvSchema>;

/** Lê e valida as variáveis do R2. Falha na inicialização se faltar algo. */
export function loadStorageEnv(
  env: NodeJS.ProcessEnv = process.env,
): StorageEnv {
  const result = storageEnvSchema.safeParse(env);
  if (!result.success) {
    const detalhes = result.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Configuração do storage (R2) inválida (${detalhes}).`);
  }
  return result.data;
}

export function buildS3Client(env: StorageEnv): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: env.R2_ENDPOINT,
    forcePathStyle: true,
    // Sem isso as URLs pré-assinadas saem com o checksum de um corpo vazio e o PUT do navegador falha.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
}
