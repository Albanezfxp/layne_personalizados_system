import { BadRequestException, Injectable } from '@nestjs/common';
import type { StoreSettings } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service.js';
import { CONFIGURACOES_PADRAO } from './settings.constants.js';
import {
  mensagemDeRegraCruzada,
  type UpdateSettingsDto,
} from './settings.schema.js';

export type Configuracoes = Omit<StoreSettings, 'id' | 'updatedAt'>;

/** O que a loja pública pode ver: nada de limites internos. */
export interface ConfiguracoesPublicas {
  storeName: string;
  whatsapp: string | null;
  pickupAddress: string | null;
  pickupHours: string | null;
  footerPhrase: string;
  allowPickup: boolean;
  allowDelivery: boolean;
  ordersPaused: boolean;
  pausedMessage: string | null;
  maxArtSizeMb: number;
  acceptedArtTypes: string[];
}

/** Quanto tempo a leitura fica na memória. Quem salva renova na hora; este é o teto para um segundo processo. */
const VALIDADE_CACHE_MS = 30_000;

@Injectable()
export class SettingsService {
  private cache?: { valor: Configuracoes; ate: number };

  constructor(private readonly prisma: PrismaService) {}

  /** Configurações atuais. Sem linha no banco, valem os padrões (nada é gravado numa leitura). */
  async obter(): Promise<Configuracoes> {
    if (this.cache && this.cache.ate > Date.now()) return this.cache.valor;
    const linha = await this.prisma.storeSettings.findUnique({
      where: { id: 1 },
    });
    const valor = this.semMetadados(linha);
    this.cache = { valor, ate: Date.now() + VALIDADE_CACHE_MS };
    return valor;
  }

  async obterPublicas(): Promise<ConfiguracoesPublicas> {
    const c = await this.obter();
    return {
      storeName: c.storeName,
      whatsapp: c.whatsapp,
      pickupAddress: c.pickupAddress,
      pickupHours: c.pickupHours,
      footerPhrase: c.footerPhrase,
      allowPickup: c.allowPickup,
      allowDelivery: c.allowDelivery,
      ordersPaused: c.ordersPaused,
      pausedMessage: c.pausedMessage,
      maxArtSizeMb: c.maxArtSizeMb,
      acceptedArtTypes: c.acceptedArtTypes,
    };
  }

  /** Salva só os campos enviados; o resto da linha fica como está. */
  async atualizar(dto: UpdateSettingsDto): Promise<Configuracoes> {
    const atual = await this.obter();
    const resultado = { ...atual, ...dto };
    const problema = mensagemDeRegraCruzada(resultado);
    if (problema) throw new BadRequestException(problema);

    const linha = await this.prisma.storeSettings.upsert({
      where: { id: 1 },
      update: dto,
      create: { id: 1, ...dto },
    });
    const valor = this.semMetadados(linha);
    this.cache = { valor, ate: Date.now() + VALIDADE_CACHE_MS };
    return valor;
  }

  private semMetadados(linha: StoreSettings | null): Configuracoes {
    if (!linha) {
      return {
        ...CONFIGURACOES_PADRAO,
        acceptedArtTypes: [...CONFIGURACOES_PADRAO.acceptedArtTypes],
      };
    }
    const { id: _id, updatedAt: _updatedAt, ...resto } = linha;
    return resto;
  }
}
