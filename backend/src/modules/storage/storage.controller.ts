import { Body, Controller, Post } from '@nestjs/common';
import {
  gerarUrlDownloadSchema,
  gerarUrlRascunhoSchema,
  type GerarUrlRascunhoDto,
  gerarUrlUploadSchema,
  type GerarUrlDownloadDto,
  type GerarUrlUploadDto,
} from './storage.schema.js';
import { StorageService } from './storage.service.js';

@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  /** Público (cliente sem login): devolve URL pré-assinada para enviar a arte. */
  @Post('upload-url')
  gerarUrlUpload(
    @Body({ schema: gerarUrlUploadSchema }) dto: GerarUrlUploadDto,
  ) {
    return this.storageService.gerarUrlUpload(dto);
  }

  /** Público: URL para subir a arte logo ao "Adicionar", antes de existir pedido. */
  @Post('rascunho-url')
  gerarUrlRascunho(
    @Body({ schema: gerarUrlRascunhoSchema }) dto: GerarUrlRascunhoDto,
  ) {
    return this.storageService.gerarUrlRascunho(dto);
  }

  // TODO(auth): restringir a admin autenticado. Ainda não existe guard de auth
  // (modules/auth e common/guards estão vazios); aplicar @UseGuards aqui assim que existir.
  @Post('download-url')
  gerarUrlDownload(
    @Body({ schema: gerarUrlDownloadSchema }) dto: GerarUrlDownloadDto,
  ) {
    return this.storageService.gerarUrlDownload(dto.chave);
  }
}
