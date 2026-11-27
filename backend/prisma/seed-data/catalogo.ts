/*
 * Catálogo inicial do seed, o mesmo de frontend/src/features/products/mock/produtos.ts
 * e frontend/src/features/products/areasImpressao.ts, já no vocabulário do banco.
 *
 * Personalizáveis: produtos, preços e medidas confirmados pela Layne em 26/11/2026
 * (ver impressao/README.md). Os demais itens (embalagem, carregadores, capinhas) ainda
 * são DADOS DE EXEMPLO.
 */

export type AcentoSeed = 'AZUL' | 'VERDE' | 'ROXO' | 'AMARELO' | 'NEUTRO';
export type DestaqueSeed = 'MAIS_VENDIDO' | 'NOVO';

export interface CorSeed {
  slug: string;
  name: string;
  hex: string;
  translucent: boolean;
}

export interface CategoriaSeed {
  slug: string;
  name: string;
  accent: AcentoSeed;
}

/** Área de impressão no viewBox do molde (unidades do SVG) e tamanho físico em mm. */
export interface TemplateSeed {
  name: string;
  viewBoxWidth: number;
  viewBoxHeight: number;
  printX: number;
  printY: number;
  printWidth: number;
  printHeight: number;
  /** Em canecas, a largura é a volta inteira imprimível. */
  printWidthMm: number;
  printHeightMm: number;
  technique: 'SUBLIMACAO' | 'DTF' | 'LASER';
  mirror: boolean;
  areaMode: 'VOLTA' | 'FRENTE' | 'FRENTE_VERSO' | 'PECA_INTEIRA';
  bleedMm: number;
}

export interface ProdutoSeed {
  slug: string;
  sku: string;
  name: string;
  capacity: string | null;
  categoria: string;
  /** Preço em reais, como string decimal ("39.90"). */
  basePrice: string;
  description: string;
  /** Slugs das cores, na ordem em que o front mostra. */
  cores: string[];
  artKey: string;
  isCustomizable: boolean;
  highlight: DestaqueSeed | null;
  variantLabel: string | null;
  /** Opções da variação (ProductVariant.size). Vazio = só variação de cor. */
  opcoes: string[];
}

/** Estoque gravado em cada variante enquanto a Layne não informa o real. */
export const ESTOQUE_INICIAL = 999;

export const CORES: CorSeed[] = [
  { slug: 'branco', name: 'Branco', hex: '#FFFFFF', translucent: false },
  { slug: 'preto', name: 'Preto', hex: '#2E2E2E', translucent: false },
  { slug: 'rosa', name: 'Rosa', hex: '#F4274F', translucent: false },
  { slug: 'azul', name: 'Azul', hex: '#0092D9', translucent: false },
  { slug: 'verde', name: 'Verde', hex: '#06AC3F', translucent: false },
  { slug: 'amarelo', name: 'Amarelo', hex: '#FCD00F', translucent: false },
  { slug: 'roxo', name: 'Roxo', hex: '#703A9C', translucent: false },
  { slug: 'prata', name: 'Prata', hex: '#C9CDD2', translucent: false },
  {
    slug: 'transparente',
    name: 'Transparente',
    hex: '#DCE7EE',
    translucent: true,
  },
  { slug: 'kraft', name: 'Kraft', hex: '#C49A6C', translucent: false },
  { slug: 'aluminio', name: 'Alumínio', hex: '#AEB4BA', translucent: false },
  { slug: 'dourado', name: 'Dourado', hex: '#D4AF37', translucent: false },
];

export const CATEGORIAS: CategoriaSeed[] = [
  { slug: 'canecas', name: 'Canecas', accent: 'AZUL' },
  { slug: 'xicaras', name: 'Xícaras', accent: 'ROXO' },
  { slug: 'copos', name: 'Copos', accent: 'VERDE' },
  { slug: 'tacas', name: 'Taças', accent: 'AMARELO' },
  { slug: 'squeezes', name: 'Squeezes e garrafas', accent: 'AZUL' },
  { slug: 'azulejos', name: 'Azulejos', accent: 'AMARELO' },
  { slug: 'embalagens', name: 'Embalagens', accent: 'NEUTRO' },
  { slug: 'carregadores', name: 'Carregadores', accent: 'VERDE' },
  { slug: 'capinhas', name: 'Capinhas', accent: 'ROXO' },
];

/** Área de impressão de cada silhueta, no viewBox 160 x 160 (AREAS do front). */
export const AREAS_POR_ARTE: Record<
  string,
  { x: number; y: number; w: number; h: number } | null
> = {
  caneca: { x: 52, y: 66, w: 44, h: 52 },
  // Modelos de caneca: silhueta própria no front, mesma área da caneca comum.
  'caneca-interior-cor': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-coracao': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-glitter': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-magica': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-casal': { x: 52, y: 66, w: 44, h: 52 },
  'caneca-chope': { x: 56, y: 52, w: 35, h: 40 },
  'copo-termico': { x: 63, y: 64, w: 35, h: 40 },
  garrafa: { x: 62, y: 78, w: 36, h: 12 },
  caixa: null,
  carregador: null,
  'carregador-inducao': null,
  capinha: null,
};

/** Azulejo: a área é a peça inteira, na proporção das medidas. */
function areaAzulejo(larguraMm: number, alturaMm: number) {
  const escala = 120 / Math.max(larguraMm, alturaMm);
  const w = Math.round(larguraMm * escala);
  const h = Math.round(alturaMm * escala);
  return { x: Math.round((160 - w) / 2), y: Math.round((160 - h) / 2), w, h };
}

type Impressao = Pick<
  TemplateSeed,
  'printWidthMm' | 'printHeightMm' | 'areaMode'
>;

const CANECA: Impressao = {
  printWidthMm: 210,
  printHeightMm: 97,
  areaMode: 'VOLTA',
};
const TERMICO: Impressao = {
  printWidthMm: 70,
  printHeightMm: 80,
  areaMode: 'FRENTE_VERSO',
};

/** Azulejos: largura x altura em mm. */
const AZULEJOS = [
  { w: 100, h: 100, preco: '28.00' },
  { w: 150, h: 150, preco: '35.00' },
  { w: 150, h: 200, preco: '48.00' },
  { w: 100, h: 300, preco: '60.00' },
  { w: 200, h: 300, preco: '75.00' },
  { w: 300, h: 400, preco: '150.00' },
];

const slugAzulejo = (a: { w: number; h: number }) =>
  `azulejo-${a.w / 10}x${a.h / 10}`;

/** Especificação de impressão de cada produto personalizável. */
const IMPRESSAO: Record<string, Impressao> = {
  'caneca-branca': CANECA,
  'caneca-alca-interior-cor': CANECA,
  'caneca-alca-coracao': CANECA,
  'caneca-glitter': CANECA,
  'caneca-magica': CANECA,
  'caneca-casal': CANECA,
  'caneca-shop-termica': TERMICO,
  'copo-termico': TERMICO,
  'garrafa-termica-glitter': {
    printWidthMm: 120,
    printHeightMm: 40,
    areaMode: 'FRENTE',
  },
  ...Object.fromEntries(
    AZULEJOS.map((a): [string, Impressao] => [
      slugAzulejo(a),
      { printWidthMm: a.w, printHeightMm: a.h, areaMode: 'PECA_INTEIRA' },
    ]),
  ),
};

const CABOS = ['USB-C para USB-C', 'USB-C para Lightning', 'Sem cabo'];

const MODELOS_CELULAR = [
  'iPhone 13',
  'iPhone 14',
  'iPhone 15',
  'iPhone 16',
  'Galaxy S24',
  'Galaxy A55',
  'Galaxy A15',
  'Moto G84',
  'Redmi Note 13',
];

/** Na ordem de relevância do front (vira Product.position). */
export const PRODUTOS: ProdutoSeed[] = [
  {
    slug: 'caneca-branca',
    sku: 'CAN-BRA',
    name: 'Caneca branca de porcelana',
    capacity: null,
    categoria: 'canecas',
    basePrice: '35.00',
    description: 'A clássica, com a arte dando a volta.',
    cores: ['branco'],
    artKey: 'caneca',
    isCustomizable: true,
    highlight: 'MAIS_VENDIDO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-alca-interior-cor',
    sku: 'CAN-COR',
    name: 'Caneca com alça e interior de cor',
    capacity: null,
    categoria: 'canecas',
    basePrice: '40.00',
    description: 'Porcelana com alça e interior coloridos.',
    cores: ['rosa', 'azul', 'verde', 'amarelo', 'preto'],
    artKey: 'caneca-interior-cor',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-alca-coracao',
    sku: 'CAN-COE',
    name: 'Caneca com alça de coração',
    capacity: null,
    categoria: 'canecas',
    basePrice: '45.00',
    description: 'Alça em formato de coração, ótima para presentear.',
    cores: ['branco'],
    artKey: 'caneca-coracao',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-glitter',
    sku: 'CAN-GLI',
    name: 'Caneca com glitter',
    capacity: null,
    categoria: 'canecas',
    basePrice: '50.00',
    description: 'Acabamento com glitter e arte dando a volta.',
    cores: ['branco'],
    artKey: 'caneca-glitter',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-magica',
    sku: 'CAN-MGC',
    name: 'Caneca mágica',
    capacity: null,
    categoria: 'canecas',
    basePrice: '60.00',
    description: 'A arte aparece com bebida quente.',
    cores: ['preto'],
    artKey: 'caneca-magica',
    isCustomizable: true,
    highlight: 'NOVO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-casal',
    sku: 'CAN-CAS',
    name: 'Caneca casal',
    capacity: null,
    categoria: 'canecas',
    basePrice: '80.00',
    description: 'Modelo casal, para presentear a dois.',
    cores: ['branco'],
    artKey: 'caneca-casal',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-shop-termica',
    sku: 'CAN-SHP',
    name: 'Caneca shop térmica',
    capacity: null,
    categoria: 'canecas',
    basePrice: '75.00',
    description: 'Térmica, com arte na frente e no verso.',
    cores: ['aluminio', 'branco'],
    artKey: 'caneca-chope',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'copo-termico',
    sku: 'COP-TERM',
    name: 'Copo térmico',
    capacity: null,
    categoria: 'copos',
    basePrice: '75.00',
    description: 'Térmico, com arte na frente e no verso.',
    cores: ['aluminio', 'branco'],
    artKey: 'copo-termico',
    isCustomizable: true,
    highlight: 'MAIS_VENDIDO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'garrafa-termica-glitter',
    sku: 'GRF-GLI',
    name: 'Garrafa térmica com glitter',
    capacity: null,
    categoria: 'squeezes',
    basePrice: '110.00',
    description: 'Garrafa térmica com arte na frente.',
    cores: ['rosa', 'dourado', 'prata', 'aluminio'],
    artKey: 'garrafa',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  ...AZULEJOS.map((a): ProdutoSeed => ({
    slug: slugAzulejo(a),
    sku: `AZU-${a.w / 10}X${a.h / 10}`,
    name: `Azulejo personalizado ${a.w / 10} × ${a.h / 10} cm`,
    capacity: null,
    categoria: 'azulejos',
    basePrice: a.preco,
    description: 'Sua foto ou arte na peça inteira.',
    cores: ['branco'],
    artKey: 'azulejo',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  })),
  {
    slug: 'caixa-presente',
    sku: 'EMB-CX',
    name: 'Caixa para presente',
    capacity: null,
    categoria: 'embalagens',
    basePrice: '9.90',
    description: 'Caixa kraft com berço para caneca ou xícara.',
    cores: ['kraft'],
    artKey: 'caixa',
    isCustomizable: false,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'carregador-turbo-20w',
    sku: 'CRG-20W',
    name: 'Carregador turbo USB-C',
    capacity: '20 W',
    categoria: 'carregadores',
    basePrice: '69.90',
    description:
      'Compacto, carrega de 0 a 50% em cerca de 30 minutos nos celulares compatíveis.',
    cores: ['branco', 'preto'],
    artKey: 'carregador',
    isCustomizable: false,
    highlight: 'MAIS_VENDIDO',
    variantLabel: 'Cabo',
    opcoes: CABOS,
  },
  {
    slug: 'carregador-duplo-35w',
    sku: 'CRG-35W',
    name: 'Carregador duplo USB-C + USB-A',
    capacity: '35 W',
    categoria: 'carregadores',
    basePrice: '89.90',
    description: 'Duas saídas para carregar o celular e o fone ao mesmo tempo.',
    cores: ['branco', 'preto'],
    artKey: 'carregador',
    isCustomizable: false,
    highlight: null,
    variantLabel: 'Cabo',
    opcoes: CABOS,
  },
  {
    slug: 'carregador-inducao-15w',
    sku: 'CRG-IND',
    name: 'Carregador por indução',
    capacity: '15 W',
    categoria: 'carregadores',
    basePrice: '79.90',
    description:
      'É só apoiar o celular: carrega sem fio, até com capinha fina.',
    cores: ['branco', 'preto', 'rosa'],
    artKey: 'carregador-inducao',
    isCustomizable: false,
    highlight: 'NOVO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'capinha-silicone',
    sku: 'CAP-SIL',
    name: 'Capinha de silicone aveludado',
    capacity: null,
    categoria: 'capinhas',
    basePrice: '49.90',
    description:
      'Toque macio por dentro e por fora, com borda que protege a câmera.',
    cores: ['rosa', 'roxo', 'azul', 'verde', 'amarelo', 'preto'],
    artKey: 'capinha',
    isCustomizable: false,
    highlight: 'MAIS_VENDIDO',
    variantLabel: 'Modelo do celular',
    opcoes: MODELOS_CELULAR,
  },
  {
    slug: 'capinha-transparente',
    sku: 'CAP-TRP',
    name: 'Capinha transparente anti-impacto',
    capacity: null,
    categoria: 'capinhas',
    basePrice: '39.90',
    description:
      'Deixa a cor do celular aparecer e tem cantos reforçados contra quedas.',
    cores: ['transparente'],
    artKey: 'capinha',
    isCustomizable: false,
    highlight: null,
    variantLabel: 'Modelo do celular',
    opcoes: MODELOS_CELULAR,
  },
  {
    slug: 'capinha-cordao',
    sku: 'CAP-CRD',
    name: 'Capinha com cordão',
    capacity: null,
    categoria: 'capinhas',
    basePrice: '69.90',
    description:
      'Celular sempre à mão: cordão transversal removível e regulável.',
    cores: ['preto', 'rosa', 'roxo'],
    artKey: 'capinha',
    isCustomizable: false,
    highlight: 'NOVO',
    variantLabel: 'Modelo do celular',
    opcoes: MODELOS_CELULAR,
  },
];

/** Template do produto personalizável (null para os prontos). */
export function templateDe(produto: ProdutoSeed): TemplateSeed | null {
  if (!produto.isCustomizable) return null;
  const impressao = IMPRESSAO[produto.slug];
  const area =
    produto.artKey === 'azulejo' && impressao
      ? areaAzulejo(impressao.printWidthMm, impressao.printHeightMm)
      : AREAS_POR_ARTE[produto.artKey];
  if (!area || !impressao) {
    throw new Error(
      `Produto personalizável sem área de impressão: ${produto.slug}`,
    );
  }
  // A Layne imprime sempre espelhado. Frente e verso usam o mesmo template (mesma medida).
  return {
    name: 'Frente',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    printX: area.x,
    printY: area.y,
    printWidth: area.w,
    printHeight: area.h,
    ...impressao,
    technique: 'SUBLIMACAO',
    mirror: true,
    bleedMm: 0,
  };
}

/** Combinações cor × opção de um produto (size null quando não há variação). */
export function variantesDe(
  produto: ProdutoSeed,
): Array<{ cor: string; size: string | null }> {
  const opcoes = produto.opcoes.length > 0 ? produto.opcoes : [null];
  return produto.cores.flatMap((cor) => opcoes.map((size) => ({ cor, size })));
}
