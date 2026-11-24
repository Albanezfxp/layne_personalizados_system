/*
 * Catálogo inicial do seed, transcrito de frontend/src/features/products/mock/produtos.ts
 * e frontend/src/features/products/areasImpressao.ts, já no vocabulário do banco.
 *
 * DADOS DE EXEMPLO: produtos, preços e áreas ainda são fictícios. Os dados reais da Layne
 * vão entrar pela importação de planilha. Este arquivo só garante que o banco reproduza
 * exatamente o que o front mostra hoje.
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
  { slug: 'transparente', name: 'Transparente', hex: '#DCE7EE', translucent: true },
  { slug: 'kraft', name: 'Kraft', hex: '#C49A6C', translucent: false },
];

export const CATEGORIAS: CategoriaSeed[] = [
  { slug: 'canecas', name: 'Canecas', accent: 'AZUL' },
  { slug: 'xicaras', name: 'Xícaras', accent: 'ROXO' },
  { slug: 'copos', name: 'Copos', accent: 'VERDE' },
  { slug: 'tacas', name: 'Taças', accent: 'AMARELO' },
  { slug: 'squeezes', name: 'Squeezes e garrafas', accent: 'AZUL' },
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
  'caneca-chope': { x: 56, y: 44, w: 36, h: 62 },
  xicara: { x: 60, y: 90, w: 36, h: 20 },
  'xicara-cha': { x: 52, y: 84, w: 52, h: 20 },
  'copo-long': { x: 64, y: 44, w: 32, h: 62 },
  'copo-termico': { x: 62, y: 60, w: 36, h: 50 },
  'copo-twister': { x: 64, y: 74, w: 32, h: 40 },
  taca: { x: 56, y: 37, w: 48, h: 30 },
  squeeze: { x: 64, y: 64, w: 32, h: 54 },
  garrafa: { x: 66, y: 58, w: 28, h: 62 },
  caixa: null,
  carregador: null,
  'carregador-inducao': null,
  capinha: null,
};

/** Área física em mm de cada produto personalizável ("20 × 9 cm" vira 200 × 90). */
const AREA_MM: Record<string, { w: number; h: number }> = {
  'caneca-porcelana-325': { w: 200, h: 90 },
  'caneca-magica-325': { w: 200, h: 90 },
  'caneca-chope-475': { w: 80, h: 100 },
  'xicara-cafe-90': { w: 50, h: 40 },
  'xicara-cha-200': { w: 70, h: 50 },
  'copo-long-drink-350': { w: 60, h: 120 },
  'copo-termico-473': { w: 70, h: 90 },
  'copo-twister-500': { w: 70, h: 80 },
  'taca-gin-580': { w: 70, h: 60 },
  'squeeze-aluminio-500': { w: 60, h: 100 },
  'garrafa-termica-750': { w: 60, h: 120 },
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
    slug: 'caneca-porcelana-325',
    sku: 'CAN-325',
    name: 'Caneca de porcelana',
    capacity: '325 ml',
    categoria: 'canecas',
    basePrice: '39.90',
    description: 'A clássica para fotos, frases e logos.',
    cores: ['branco', 'rosa', 'azul', 'verde', 'preto'],
    artKey: 'caneca',
    isCustomizable: true,
    highlight: 'MAIS_VENDIDO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-magica-325',
    sku: 'CAN-MAG',
    name: 'Caneca mágica',
    capacity: '325 ml',
    categoria: 'canecas',
    basePrice: '54.90',
    description: 'Preta por fora: a arte aparece com bebida quente.',
    cores: ['preto'],
    artKey: 'caneca',
    isCustomizable: true,
    highlight: 'NOVO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'caneca-chope-475',
    sku: 'CAN-CHP',
    name: 'Caneca de chope',
    capacity: '475 ml',
    categoria: 'canecas',
    basePrice: '49.90',
    description: 'Vidro jateado com alça grossa, para nomes, datas e logos.',
    cores: ['transparente'],
    artKey: 'caneca-chope',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'xicara-cafe-90',
    sku: 'XIC-090',
    name: 'Xícara de café com pires',
    capacity: '90 ml',
    categoria: 'xicaras',
    basePrice: '29.90',
    description: 'Par de xícara e pires para o cafezinho com a sua marca.',
    cores: ['branco', 'preto'],
    artKey: 'xicara',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'xicara-cha-200',
    sku: 'XIC-200',
    name: 'Xícara de chá com pires',
    capacity: '200 ml',
    categoria: 'xicaras',
    basePrice: '34.90',
    description: 'Xícara larga, boa para frases curtas.',
    cores: ['branco', 'rosa', 'azul'],
    artKey: 'xicara-cha',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'copo-long-drink-350',
    sku: 'COP-LD350',
    name: 'Copo long drink',
    capacity: '350 ml',
    categoria: 'copos',
    basePrice: '14.90',
    description: 'Acrílico resistente, sucesso em festas e aniversários.',
    cores: ['transparente', 'rosa', 'azul', 'verde', 'amarelo', 'roxo'],
    artKey: 'copo-long',
    isCustomizable: true,
    highlight: 'MAIS_VENDIDO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'copo-termico-473',
    sku: 'COP-TRM',
    name: 'Copo térmico inox',
    capacity: '473 ml',
    categoria: 'copos',
    basePrice: '89.90',
    description: 'Parede dupla e tampa, com gravação da sua arte.',
    cores: ['preto', 'branco', 'rosa', 'azul', 'verde'],
    artKey: 'copo-termico',
    isCustomizable: true,
    highlight: 'NOVO',
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'copo-twister-500',
    sku: 'COP-TWS',
    name: 'Copo twister com canudo',
    capacity: '500 ml',
    categoria: 'copos',
    basePrice: '19.90',
    description: 'Com tampa e canudo, ideal para lembrancinhas.',
    cores: ['rosa', 'azul', 'verde', 'amarelo', 'roxo'],
    artKey: 'copo-twister',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'taca-gin-580',
    sku: 'TAC-GIN',
    name: 'Taça de gin',
    capacity: '580 ml',
    categoria: 'tacas',
    basePrice: '24.90',
    description: 'Acrílico com bojo largo para nomes e datas.',
    cores: ['transparente', 'rosa', 'roxo'],
    artKey: 'taca',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'squeeze-aluminio-500',
    sku: 'SQZ-500',
    name: 'Squeeze de alumínio',
    capacity: '500 ml',
    categoria: 'squeezes',
    basePrice: '39.90',
    description: 'Leve, com mosquetão, para academia e eventos.',
    cores: ['prata', 'preto', 'rosa', 'azul'],
    artKey: 'squeeze',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
  {
    slug: 'garrafa-termica-750',
    sku: 'GRF-750',
    name: 'Garrafa térmica inox',
    capacity: '750 ml',
    categoria: 'squeezes',
    basePrice: '99.90',
    description: 'Parede dupla para bebidas quentes ou geladas.',
    cores: ['preto', 'branco', 'verde'],
    artKey: 'garrafa',
    isCustomizable: true,
    highlight: null,
    variantLabel: null,
    opcoes: [],
  },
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
    description: 'É só apoiar o celular: carrega sem fio, até com capinha fina.',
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

/** Template "Frente" do produto personalizável (null para os prontos). */
export function templateDe(produto: ProdutoSeed): TemplateSeed | null {
  if (!produto.isCustomizable) return null;
  const area = AREAS_POR_ARTE[produto.artKey];
  const mm = AREA_MM[produto.slug];
  if (!area || !mm) {
    throw new Error(
      `Produto personalizável sem área de impressão: ${produto.slug}`,
    );
  }
  return {
    name: 'Frente',
    viewBoxWidth: 160,
    viewBoxHeight: 160,
    printX: area.x,
    printY: area.y,
    printWidth: area.w,
    printHeight: area.h,
    printWidthMm: mm.w,
    printHeightMm: mm.h,
  };
}

/** Combinações cor × opção de um produto (size null quando não há variação). */
export function variantesDe(
  produto: ProdutoSeed,
): Array<{ cor: string; size: string | null }> {
  const opcoes = produto.opcoes.length > 0 ? produto.opcoes : [null];
  return produto.cores.flatMap((cor) => opcoes.map((size) => ({ cor, size })));
}
