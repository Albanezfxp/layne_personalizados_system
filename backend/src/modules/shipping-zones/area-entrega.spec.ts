import { describe, expect, it } from 'vitest';
import { AREA_ENTREGA, buscarBairro } from './area-entrega.js';

describe('área de entrega', () => {
  it.each([
    ['Cabedelo', 'Centro', '5.00'],
    ['Cabedelo', 'Camboinha', '6.00'],
    ['Cabedelo', 'Poço', '6.00'],
    ['Cabedelo', 'Intermares', '8.00'],
    ['Cabedelo', 'Jacaré', '8.00'],
    ['João Pessoa', 'Centro', '10.00'],
  ])('%s / %s custa %s', (cidade, bairro, valor) => {
    expect(buscarBairro(cidade, bairro)?.valor).toBe(valor);
  });

  it('ignora acentos, caixa e espaços', () => {
    expect(buscarBairro(' joao  pessoa ', 'MANAIRA')?.bairro).toBe('Manaíra');
  });

  it('não atende fora das duas cidades', () => {
    expect(buscarBairro('Santa Rita', 'Centro')).toBeUndefined();
  });

  it('não repete bairro na mesma cidade', () => {
    const chaves = AREA_ENTREGA.map((a) => `${a.cidade}/${a.bairro}`);
    expect(new Set(chaves).size).toBe(chaves.length);
  });
});
