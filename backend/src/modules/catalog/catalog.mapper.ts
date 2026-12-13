/*
 * Converte as linhas do banco para o formato que o front já usa (frontend/src/types/produto.ts).
 * Função pura: não acessa o banco, então é fácil de testar.
 */

export interface CorBanco {
  slug: string;
  name: string;
  hex: string;
  translucent: boolean;
}

export interface CategoriaBanco {
  slug: string;
  name: string;
  accent: string;
}

export interface ProdutoBanco {
  slug: string;
  name: string;
  description: string | null;
  basePrice: { toString(): string };
  isCustomizable: boolean;
  onDemand: boolean;
  artKey: string;
  capacity: string | null;
  highlight: string | null;
  variantLabel: string | null;
  externalCode: string | null;
  category: { slug: string };
  variants: Array<{
    id: string;
    size: string | null;
    stock: number;
    color: CorBanco | null;
  }>;
  designTemplates: Array<{
    name: string;
    printWidthMm: number;
    printHeightMm: number;
    technique: string;
    mirror: boolean;
    areaMode: string;
    bleedMm: number;
  }>;
}

export interface CorProdutoApi {
  id: string;
  nome: string;
  hex: string;
  translucida?: boolean;
}

export interface ProdutoApi {
  id: string;
  sku: string;
  nome: string;
  capacidade?: string;
  categoria: string;
  precoCentavos: number;
  descricao: string;
  cores: CorProdutoApi[];
  arte: string;
  personalizavel: boolean;
  /** Sob demanda: sem limite de quantidade; o estoque das variantes é ignorado. */
  sobDemanda: boolean;
  areaImpressao?: string;
  printSpec?: {
    larguraMm: number;
    alturaMm: number;
    modo: string;
    tecnica: string;
    espelhar: boolean;
    sangriaMm: number;
  };
  destaque?: 'mais-vendido' | 'novo';
  variacao?: { nome: string; opcoes: string[] };
  variantes: Array<{
    id: string;
    corId: string | null;
    opcao: string | null;
    estoque: number;
  }>;
}

/** "39.90" → 3990 (sem passar por float). */
export function paraCentavos(valor: { toString(): string }): number {
  const [reais, cents = ''] = valor.toString().split('.');
  return Number(reais) * 100 + Number(cents.padEnd(2, '0').slice(0, 2));
}

/** 200 × 90 mm → "20 × 9 cm". */
export function formatarAreaCm(larguraMm: number, alturaMm: number): string {
  const cm = (mm: number) => String(mm / 10).replace('.', ',');
  return `${cm(larguraMm)} × ${cm(alturaMm)} cm`;
}

export function mapearCor(c: CorBanco): CorProdutoApi {
  return {
    id: c.slug,
    nome: c.name,
    hex: c.hex,
    ...(c.translucent && { translucida: true }),
  };
}

export function mapearCategoria(c: CategoriaBanco) {
  return { id: c.slug, nome: c.name, acento: c.accent.toLowerCase() };
}

export function mapearProduto(p: ProdutoBanco): ProdutoApi {
  // Cores distintas, na ordem em que aparecem nas variantes.
  const cores = new Map<string, CorProdutoApi>();
  const opcoes: string[] = [];
  for (const v of p.variants) {
    if (v.color && !cores.has(v.color.slug)) {
      cores.set(v.color.slug, mapearCor(v.color));
    }
    if (v.size && !opcoes.includes(v.size)) opcoes.push(v.size);
  }

  const template = p.designTemplates[0];

  return {
    id: p.slug,
    sku: p.externalCode ?? p.slug,
    nome: p.name,
    ...(p.capacity && { capacidade: p.capacity }),
    categoria: p.category.slug,
    precoCentavos: paraCentavos(p.basePrice),
    descricao: p.description ?? '',
    cores: [...cores.values()],
    arte: p.artKey,
    personalizavel: p.isCustomizable,
    sobDemanda: p.onDemand,
    ...(p.isCustomizable &&
      template && {
        areaImpressao: formatarAreaCm(
          template.printWidthMm,
          template.printHeightMm,
        ),
        printSpec: {
          larguraMm: template.printWidthMm,
          alturaMm: template.printHeightMm,
          modo: template.areaMode,
          tecnica: template.technique,
          espelhar: template.mirror,
          sangriaMm: template.bleedMm,
        },
      }),
    ...(p.highlight && {
      destaque:
        p.highlight === 'NOVO' ? ('novo' as const) : ('mais-vendido' as const),
    }),
    ...(p.variantLabel &&
      opcoes.length > 0 && { variacao: { nome: p.variantLabel, opcoes } }),
    variantes: p.variants.map((v) => ({
      id: v.id,
      corId: v.color?.slug ?? null,
      opcao: v.size,
      estoque: v.stock,
    })),
  };
}
