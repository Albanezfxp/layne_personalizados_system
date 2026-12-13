import { randomUUID } from 'node:crypto';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { SettingsService } from '../settings/settings.service.js';
import {
  CACHE_CONTROL_PREVIEW,
  EXPIRACAO_DOWNLOAD_SEGUNDOS,
  EXPIRACAO_PREVIEW_SEGUNDOS,
  EXPIRACAO_UPLOAD_SEGUNDOS,
  JANELA_ASSINATURA_PREVIEW_SEGUNDOS,
  PREFIXO_ARTES,
  PREFIXO_RASCUNHO,
  STORAGE_BUCKET,
  STORAGE_S3_CLIENT,
  TAMANHO_MAXIMO_ARTE_BYTES,
  TIPOS_ARTE_PERMITIDOS,
  TIPOS_RASCUNHO_PERMITIDOS,
  type ContentTypeArte,
} from './storage.constants.js';

export interface GerarUrlUploadInput {
  pedidoId: string;
  nomeArquivo: string;
  contentType: string;
  tamanho: number;
}

export interface UrlUploadResult {
  chave: string;
  url: string;
  expiraEm: Date;
}

export interface UrlDownloadResult {
  url: string;
  expiraEm: Date;
}

export interface UrlPreviewResult extends UrlDownloadResult {
  /** Tempo que resta à URL, medido no servidor (não depende do relógio do aparelho). */
  validaPorSegundos: number;
}

const PEDIDO_ID_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;
const CHAVE_VALIDA = /^artes\/[A-Za-z0-9_-]+\/[0-9a-f-]{36}\.[a-z0-9]+$/;
export const CHAVE_RASCUNHO_VALIDA =
  /^rascunhos\/[0-9a-f-]{36}\.(png|jpg|webp)$/;

export interface ObjetoPromovido {
  chave: string;
  contentType: string;
  tamanho: number;
}

@Injectable()
export class StorageService {
  constructor(
    @Inject(STORAGE_S3_CLIENT) private readonly s3: S3Client,
    @Inject(STORAGE_BUCKET) private readonly bucket: string,
    private readonly settings: SettingsService,
  ) {}

  /**
   * Tamanho e formatos que a Layne definiu no painel. O teto fixo (TAMANHO_MAXIMO_ARTE_BYTES)
   * continua valendo por cima: a configuração só pode ser igual ou menor.
   */
  private async conferirRegrasDaLoja(
    extensao: string,
    tamanho: number,
  ): Promise<void> {
    const { maxArtSizeMb, acceptedArtTypes } = await this.settings.obter();
    if (!acceptedArtTypes.includes(extensao)) {
      throw new BadRequestException(
        `A loja não aceita arquivos ${extensao.toUpperCase()}. Formatos aceitos: ${acceptedArtTypes.map((t) => t.toUpperCase()).join(', ')}.`,
      );
    }
    const limite = Math.min(maxArtSizeMb * 1024 * 1024, TAMANHO_MAXIMO_ARTE_BYTES);
    if (tamanho > limite) {
      throw new BadRequestException(
        `O arquivo excede o limite de ${Math.floor(limite / 1024 / 1024)} MB.`,
      );
    }
  }

  async gerarUrlUpload(input: GerarUrlUploadInput): Promise<UrlUploadResult> {
    const { pedidoId, contentType, tamanho } = input;

    if (!PEDIDO_ID_VALIDO.test(pedidoId)) {
      throw new BadRequestException('Id do pedido inválido.');
    }
    if (!Object.hasOwn(TIPOS_ARTE_PERMITIDOS, contentType)) {
      throw new BadRequestException(
        'Tipo de arquivo não suportado. Use PNG, JPEG, WEBP, SVG ou PDF.',
      );
    }
    const extensao = TIPOS_ARTE_PERMITIDOS[contentType as ContentTypeArte];
    if (!Number.isInteger(tamanho) || tamanho <= 0) {
      throw new BadRequestException('O tamanho do arquivo é inválido.');
    }
    await this.conferirRegrasDaLoja(extensao, tamanho);

    // O nome enviado pelo cliente nunca entra na chave: só a extensão derivada do tipo.
    const chave = `artes/${pedidoId}/${randomUUID()}.${extensao}`;
    const url = await getSignedUrl(
      this.s3,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        ContentType: contentType,
        ContentLength: tamanho,
      }),
      { expiresIn: EXPIRACAO_UPLOAD_SEGUNDOS },
    );
    return { chave, url, expiraEm: this.expiraEm(EXPIRACAO_UPLOAD_SEGUNDOS) };
  }

  /** URL de upload para uma arte que ainda não tem pedido (prefixo rascunhos/). */
  async gerarUrlRascunho(input: {
    contentType: string;
    tamanho: number;
  }): Promise<UrlUploadResult> {
    const { contentType, tamanho } = input;
    if (!Object.hasOwn(TIPOS_RASCUNHO_PERMITIDOS, contentType)) {
      throw new BadRequestException(
        'Tipo de arquivo não suportado. Use PNG, JPEG ou WEBP.',
      );
    }
    if (!Number.isInteger(tamanho) || tamanho <= 0) {
      throw new BadRequestException('O tamanho do arquivo é inválido.');
    }
    const extensao =
      TIPOS_RASCUNHO_PERMITIDOS[
        contentType as keyof typeof TIPOS_RASCUNHO_PERMITIDOS
      ];
    await this.conferirRegrasDaLoja(extensao, tamanho);
    const chave = `${PREFIXO_RASCUNHO}${randomUUID()}.${extensao}`;
    const url = await getSignedUrl(
      this.s3,
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        ContentType: contentType,
        ContentLength: tamanho,
      }),
      { expiresIn: EXPIRACAO_UPLOAD_SEGUNDOS },
    );
    return { chave, url, expiraEm: this.expiraEm(EXPIRACAO_UPLOAD_SEGUNDOS) };
  }

  /**
   * Move um rascunho para artes/{pedidoId}/. Lê tipo e tamanho reais do objeto
   * (não confia no cliente). Falha com 400 se o rascunho já expirou.
   */
  async promoverRascunho(
    chaveRascunho: string,
    pedidoId: string,
  ): Promise<ObjetoPromovido> {
    if (!CHAVE_RASCUNHO_VALIDA.test(chaveRascunho)) {
      throw new BadRequestException('Chave de rascunho inválida.');
    }
    if (!PEDIDO_ID_VALIDO.test(pedidoId)) {
      throw new BadRequestException('Id do pedido inválido.');
    }
    let head;
    try {
      head = await this.s3.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: chaveRascunho }),
      );
    } catch (e) {
      if (this.naoEncontrado(e)) {
        throw new BadRequestException(
          'A personalização expirou. Refaça a arte e adicione ao carrinho de novo.',
        );
      }
      throw e;
    }
    const contentType = head.ContentType ?? '';
    if (!Object.hasOwn(TIPOS_RASCUNHO_PERMITIDOS, contentType)) {
      throw new BadRequestException('Tipo de arquivo do rascunho inválido.');
    }
    const extensao =
      TIPOS_RASCUNHO_PERMITIDOS[
        contentType as keyof typeof TIPOS_RASCUNHO_PERMITIDOS
      ];
    const chave = `${PREFIXO_ARTES}${pedidoId}/${randomUUID()}.${extensao}`;
    await this.s3.send(
      new CopyObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        CopySource: `${this.bucket}/${chaveRascunho}`,
        ContentType: contentType,
        MetadataDirective: 'REPLACE',
      }),
    );
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: chaveRascunho }),
    );
    return { chave, contentType, tamanho: head.ContentLength ?? 0 };
  }

  /** Lê o objeto inteiro (usado para converter PNG em JPEG/PDF no download). */
  async lerObjeto(chave: string): Promise<Buffer> {
    this.validarChave(chave);
    const res = await this.s3.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: chave }),
    );
    if (!res.Body) throw new BadRequestException('Arquivo vazio.');
    return Buffer.from(await res.Body.transformToByteArray());
  }

  private naoEncontrado(e: unknown): boolean {
    const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
    return (
      err?.name === 'NotFound' ||
      err?.name === 'NoSuchKey' ||
      err?.$metadata?.httpStatusCode === 404
    );
  }

  async gerarUrlDownload(chave: string): Promise<UrlDownloadResult> {
    this.validarChave(chave);
    const url = await getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.bucket, Key: chave }),
      { expiresIn: EXPIRACAO_DOWNLOAD_SEGUNDOS },
    );
    return { url, expiraEm: this.expiraEm(EXPIRACAO_DOWNLOAD_SEGUNDOS) };
  }

  /**
   * URL para exibir um PREVIEW: a mesma durante a janela de assinatura, com cache privado no
   * navegador. Não usar para a arte em alta nem para os originais (use `gerarUrlDownload`).
   */
  async gerarUrlPreview(
    chave: string,
    agora = Date.now(),
  ): Promise<UrlPreviewResult> {
    this.validarChave(chave);
    const janela = JANELA_ASSINATURA_PREVIEW_SEGUNDOS * 1000;
    const assinadaEm = Math.floor(agora / janela) * janela;
    const venceEm = assinadaEm + EXPIRACAO_PREVIEW_SEGUNDOS * 1000;
    const url = await getSignedUrl(
      this.s3,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: chave,
        ResponseCacheControl: CACHE_CONTROL_PREVIEW,
      }),
      {
        expiresIn: EXPIRACAO_PREVIEW_SEGUNDOS,
        signingDate: new Date(assinadaEm),
      },
    );
    return {
      url,
      expiraEm: new Date(venceEm),
      validaPorSegundos: Math.floor((venceEm - agora) / 1000),
    };
  }

  async remover(chave: string): Promise<void> {
    this.validarChave(chave);
    await this.s3.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: chave }),
    );
  }

  private validarChave(chave: string): void {
    if (!CHAVE_VALIDA.test(chave)) {
      throw new BadRequestException('Chave de arquivo inválida.');
    }
  }

  private expiraEm(segundos: number): Date {
    return new Date(Date.now() + segundos * 1000);
  }
}
