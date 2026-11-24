import { describe, expect, it } from 'vitest';
import {
  CORES,
  PRODUTOS,
  templateDe,
  variantesDe,
} from '../../../prisma/seed-data/catalogo.js';
import {
  formatarAreaCm,
  mapearProduto,
  paraCentavos,
  type ProdutoBanco,
} from './catalog.mapper.js';

/** Monta o que o Prisma devolveria para um produto do seed. */
function doSeed(slug: string): ProdutoBanco {
  const p = PRODUTOS.find((x) => x.slug === slug)!;
  const tpl = templateDe(p);
  return {
    slug: p.slug,
    name: p.name,
    description: p.description,
    basePrice: p.basePrice,
    isCustomizable: p.isCustomizable,
    artKey: p.artKey,
    capacity: p.capacity,
    highlight: p.highlight,
    variantLabel: p.variantLabel,
    externalCode: p.sku,
    category: { slug: p.categoria },
    variants: variantesDe(p).map((v, i) => ({
      id: `v${i}`,
      size: v.size,
      stock: 999,
      color: CORES.find((c) => c.slug === v.cor)!,
    })),
    designTemplates: tpl ? [tpl] : [],
  };
}

describe('conversões', () => {
  it('converte preço decimal em centavos sem erro de float', () => {
    expect(paraCentavos('39.90')).toBe(3990);
    expect(paraCentavos('39.9')).toBe(3990);
    expect(paraCentavos('9')).toBe(900);
    expect(paraCentavos('0.07')).toBe(7);
  });

  it('formata a área em cm', () => {
    expect(formatarAreaCm(200, 90)).toBe('20 × 9 cm');
    expect(formatarAreaCm(55, 40)).toBe('5,5 × 4 cm');
  });
});

describe('mapearProduto', () => {
  it('caneca: personalizável, com área, destaque e 5 cores', () => {
    const r = mapearProduto(doSeed('caneca-porcelana-325'));
    expect(r).toMatchObject({
      id: 'caneca-porcelana-325',
      sku: 'CAN-325',
      nome: 'Caneca de porcelana',
      capacidade: '325 ml',
      categoria: 'canecas',
      precoCentavos: 3990,
      arte: 'caneca',
      personalizavel: true,
      areaImpressao: '20 × 9 cm',
      destaque: 'mais-vendido',
    });
    expect(r.cores.map((c) => c.id)).toEqual([
      'branco',
      'rosa',
      'azul',
      'verde',
      'preto',
    ]);
    expect(r.variacao).toBeUndefined();
    expect(r.variantes).toHaveLength(5);
  });

  it('cor transparente leva translucida: true; as demais não têm o campo', () => {
    const r = mapearProduto(doSeed('copo-long-drink-350'));
    expect(r.cores[0]).toEqual({
      id: 'transparente',
      nome: 'Transparente',
      hex: '#DCE7EE',
      translucida: true,
    });
    expect('translucida' in r.cores[1]).toBe(false);
  });

  it('capinha: pronta, sem área, 6 cores × 9 modelos = 54 variantes', () => {
    const r = mapearProduto(doSeed('capinha-silicone'));
    expect(r.personalizavel).toBe(false);
    expect(r.areaImpressao).toBeUndefined();
    expect(r.cores).toHaveLength(6);
    expect(r.variacao?.nome).toBe('Modelo do celular');
    expect(r.variacao?.opcoes).toHaveLength(9);
    expect(r.variantes).toHaveLength(54);
  });

  it('caixa: sem capacidade, destaque nem variação', () => {
    const r = mapearProduto(doSeed('caixa-presente'));
    expect(r.personalizavel).toBe(false);
    expect('capacidade' in r).toBe(false);
    expect('destaque' in r).toBe(false);
    expect('variacao' in r).toBe(false);
  });

  it('o seed inteiro soma 18 produtos, 11 personalizáveis e 144 variantes', () => {
    const todos = PRODUTOS.map((p) => mapearProduto(doSeed(p.slug)));
    expect(todos).toHaveLength(18);
    expect(todos.filter((p) => p.personalizavel)).toHaveLength(11);
    expect(todos.reduce((n, p) => n + p.variantes.length, 0)).toBe(144);
  });
});
