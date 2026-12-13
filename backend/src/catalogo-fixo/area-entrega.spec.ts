import { describe, expect, it } from 'vitest';
import {
  AREA_ENTREGA,
  GRUPOS_INICIAIS,
  grupoInicialDe,
} from './area-entrega.js';

describe('carga inicial da área de entrega', () => {
  it('não repete bairro na mesma cidade', () => {
    const chaves = AREA_ENTREGA.map((a) => `${a.cidade}/${a.bairro}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it('todo bairro cai num grupo inicial', () => {
    for (const b of AREA_ENTREGA) {
      expect(
        GRUPOS_INICIAIS[grupoInicialDe(b)],
        `${b.cidade}/${b.bairro}`,
      ).toBeTruthy();
    }
  });

  it.each([
    ['Cabedelo', 'Centro', 'Região central'],
    ['Cabedelo', 'Camboinha', 'Camboinha ao Poço'],
    ['Cabedelo', 'Poço', 'Camboinha ao Poço'],
    ['Cabedelo', 'Intermares', 'Depois do Poço'],
    ['Cabedelo', 'Salinas', 'Demais bairros de Cabedelo'],
    ['João Pessoa', 'Manaíra', 'João Pessoa'],
  ])('%s / %s fica em "%s"', (cidade, bairro, grupo) => {
    const b = AREA_ENTREGA.find(
      (a) => a.cidade === cidade && a.bairro === bairro,
    )!;
    expect(GRUPOS_INICIAIS[grupoInicialDe(b)]).toBe(grupo);
  });
});
