import { vi } from 'vitest';
import { CONFIGURACOES_PADRAO } from './settings.constants.js';
import type { Configuracoes } from './settings.service.js';

/** SettingsService falso para os testes dos módulos que o consultam: devolve os padrões, com ajustes opcionais. */
export function settingsMock(ajustes: Partial<Configuracoes> = {}) {
  const valor: Configuracoes = {
    ...CONFIGURACOES_PADRAO,
    acceptedArtTypes: [...CONFIGURACOES_PADRAO.acceptedArtTypes],
    ...ajustes,
  };
  return { obter: vi.fn(async () => valor) };
}
