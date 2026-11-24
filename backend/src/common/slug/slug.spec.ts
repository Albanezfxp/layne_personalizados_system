import { describe, expect, it } from 'vitest';
import { proximoSlugLivre, slugify } from './slug.js';

describe('slugify', () => {
  it('remove acentos, espaços e símbolos', () => {
    expect(slugify('Xícara de Chá 200 ml')).toBe('xicara-de-cha-200-ml');
    expect(slugify('  Rosa   Chiclete! ')).toBe('rosa-chiclete');
  });

  it('usa o fallback quando não sobra nada', () => {
    expect(slugify('***', 'cor')).toBe('cor');
  });
});

describe('proximoSlugLivre', () => {
  it('devolve a base quando está livre', () => {
    expect(proximoSlugLivre('rosa', ['azul'])).toBe('rosa');
  });

  it('adiciona sufixo quando a base já existe (cor renomeada mantém o slug antigo)', () => {
    expect(proximoSlugLivre('rosa', ['rosa'])).toBe('rosa-2');
    expect(proximoSlugLivre('rosa', ['rosa', 'rosa-2', 'rosa-3'])).toBe('rosa-4');
  });
});
