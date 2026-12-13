import type { Categoria, CorProduto, EspecImpressao, Produto, TipoArte } from '../../../types/produto'

/*
 * Catálogo local (mock). Personalizáveis: produtos, preços e medidas confirmados pela Layne em
 * 26/11/2026 (ver impressao/README.md) e iguais ao seed do backend. Os demais itens (embalagem,
 * carregadores, capinhas) ainda são DADOS DE EXEMPLO.
 */

export const TODAS_CATEGORIAS: Categoria[] = [
  { id: 'canecas', nome: 'Canecas', acento: 'azul' },
  { id: 'xicaras', nome: 'Xícaras', acento: 'roxo' },
  { id: 'copos', nome: 'Copos', acento: 'verde' },
  { id: 'tacas', nome: 'Taças', acento: 'amarelo' },
  { id: 'squeezes', nome: 'Squeezes e garrafas', acento: 'azul' },
  { id: 'azulejos', nome: 'Azulejos', acento: 'amarelo' },
  { id: 'embalagens', nome: 'Embalagens', acento: 'neutro' },
  { id: 'carregadores', nome: 'Carregadores', acento: 'verde' },
  { id: 'capinhas', nome: 'Capinhas', acento: 'roxo' },
]

/** Cores de produto (dado de catálogo, não token de interface). */
export const CORES = {
  branco: { id: 'branco', nome: 'Branco', hex: '#FFFFFF' },
  preto: { id: 'preto', nome: 'Preto', hex: '#2E2E2E' },
  rosa: { id: 'rosa', nome: 'Rosa', hex: '#F4274F' },
  azul: { id: 'azul', nome: 'Azul', hex: '#0092D9' },
  verde: { id: 'verde', nome: 'Verde', hex: '#06AC3F' },
  amarelo: { id: 'amarelo', nome: 'Amarelo', hex: '#FCD00F' },
  roxo: { id: 'roxo', nome: 'Roxo', hex: '#703A9C' },
  prata: { id: 'prata', nome: 'Prata', hex: '#C9CDD2' },
  transparente: { id: 'transparente', nome: 'Transparente', hex: '#DCE7EE', translucida: true },
  kraft: { id: 'kraft', nome: 'Kraft', hex: '#C49A6C' },
  aluminio: { id: 'aluminio', nome: 'Alumínio', hex: '#AEB4BA' },
  dourado: { id: 'dourado', nome: 'Dourado', hex: '#D4AF37' },
} satisfies Record<string, CorProduto>

/** Modelos aceitos nas capinhas (mock: a lista real vem da planilha da Layne). */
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
]

/**
 * Temporário: loja só com personalizáveis. Para voltar a exibir os demais
 * produtos, troque para `false`.
 */
export const SOMENTE_PERSONALIZAVEIS = true

/* ---------- Personalizáveis ---------- */

/** A Layne imprime sempre espelhado, hoje tudo em sublimação (a garrafa também aceita laser). */
function impressao(larguraMm: number, alturaMm: number, modo: EspecImpressao['modo']): EspecImpressao {
  return { larguraMm, alturaMm, modo, tecnica: 'SUBLIMACAO', espelhar: true }
}

const cm = (mm: number) => String(mm / 10).replace('.', ',')

type DadosPersonalizavel = Omit<Produto, 'personalizavel' | 'areaImpressao' | 'impressao'> & { impressao: EspecImpressao }

function personalizavel(p: DadosPersonalizavel): Produto {
  return { ...p, personalizavel: true, areaImpressao: `${cm(p.impressao.larguraMm)} × ${cm(p.impressao.alturaMm)} cm` }
}

const CANECA = impressao(210, 97, 'VOLTA')
const TERMICO = impressao(70, 80, 'FRENTE_VERSO')

function caneca(
  id: string,
  sku: string,
  nome: string,
  precoCentavos: number,
  descricao: string,
  cores: CorProduto[],
  arte: TipoArte = 'caneca',
) {
  return personalizavel({ id, sku, nome, categoria: 'canecas', precoCentavos, descricao, cores, arte, impressao: CANECA })
}

/** Azulejos: largura e altura em mm. */
function azulejo(larguraMm: number, alturaMm: number, precoCentavos: number) {
  const medida = `${larguraMm / 10}x${alturaMm / 10}`
  return personalizavel({
    id: `azulejo-${medida}`,
    sku: `AZU-${medida.toUpperCase()}`,
    nome: `Azulejo personalizado ${cm(larguraMm)} × ${cm(alturaMm)} cm`,
    categoria: 'azulejos',
    precoCentavos,
    descricao: 'Sua foto ou arte na peça inteira.',
    cores: [CORES.branco],
    arte: 'azulejo',
    impressao: impressao(larguraMm, alturaMm, 'PECA_INTEIRA'),
  })
}

const PERSONALIZAVEIS: Produto[] = [
  { ...caneca('caneca-branca', 'CAN-BRA', 'Caneca branca de porcelana', 3500, 'A clássica, com a arte dando a volta.', [CORES.branco]), destaque: 'mais-vendido' },
  caneca('caneca-alca-interior-cor', 'CAN-COR', 'Caneca com alça e interior de cor', 4000, 'Porcelana com alça e interior coloridos.', [CORES.rosa, CORES.azul, CORES.verde, CORES.amarelo, CORES.preto], 'caneca-interior-cor'),
  caneca('caneca-alca-coracao', 'CAN-COE', 'Caneca com alça de coração', 4500, 'Alça em formato de coração, ótima para presentear.', [CORES.branco], 'caneca-coracao'),
  caneca('caneca-glitter', 'CAN-GLI', 'Caneca com glitter', 5000, 'Acabamento com glitter e arte dando a volta.', [CORES.prata], 'caneca-glitter'),
  { ...caneca('caneca-magica', 'CAN-MGC', 'Caneca mágica', 6000, 'A arte aparece com bebida quente.', [CORES.preto], 'caneca-magica'), destaque: 'novo' },
  caneca('caneca-casal', 'CAN-CAS', 'Caneca casal', 8000, 'Modelo casal, para presentear a dois.', [CORES.branco], 'caneca-casal'),
  personalizavel({
    id: 'caneca-shop-termica',
    sku: 'CAN-SHP',
    nome: 'Caneca shop térmica',
    categoria: 'canecas',
    precoCentavos: 7500,
    descricao: 'Térmica, com arte na frente e no verso.',
    cores: [CORES.aluminio, CORES.branco],
    arte: 'caneca-chope',
    impressao: TERMICO,
  }),
  personalizavel({
    id: 'copo-termico',
    sku: 'COP-TERM',
    nome: 'Copo térmico',
    categoria: 'copos',
    precoCentavos: 7500,
    descricao: 'Térmico, com arte na frente e no verso.',
    cores: [CORES.aluminio, CORES.branco],
    arte: 'copo-termico',
    impressao: TERMICO,
    destaque: 'mais-vendido',
  }),
  personalizavel({
    id: 'garrafa-termica-glitter',
    sku: 'GRF-GLI',
    nome: 'Garrafa térmica com glitter',
    categoria: 'squeezes',
    precoCentavos: 11000,
    descricao: 'Garrafa térmica com arte na frente.',
    cores: [CORES.rosa, CORES.dourado, CORES.prata, CORES.aluminio],
    arte: 'garrafa',
    impressao: impressao(120, 40, 'FRENTE'),
  }),
  azulejo(100, 100, 2800),
  azulejo(150, 150, 3500),
  azulejo(150, 200, 4800),
  azulejo(100, 300, 6000),
  azulejo(200, 300, 7500),
  azulejo(300, 400, 15000),
]

/** Inclui o que está oculto na loja (o painel ainda precisa mostrar pedidos desses itens). */
export const TODOS_PRODUTOS: Produto[] = [
  ...PERSONALIZAVEIS,
  {
    id: 'caixa-presente',
    sku: 'EMB-CX',
    nome: 'Caixa para presente',
    categoria: 'embalagens',
    precoCentavos: 990,
    descricao: 'Caixa kraft com berço para caneca ou xícara.',
    cores: [CORES.kraft],
    arte: 'caixa',
    personalizavel: false,
  },
  {
    id: 'carregador-turbo-20w',
    sku: 'CRG-20W',
    nome: 'Carregador turbo USB-C',
    capacidade: '20 W',
    categoria: 'carregadores',
    precoCentavos: 6990,
    descricao: 'Compacto, carrega de 0 a 50% em cerca de 30 minutos nos celulares compatíveis.',
    cores: [CORES.branco, CORES.preto],
    arte: 'carregador',
    personalizavel: false,
    destaque: 'mais-vendido',
    variacao: { nome: 'Cabo', opcoes: ['USB-C para USB-C', 'USB-C para Lightning', 'Sem cabo'] },
  },
  {
    id: 'carregador-duplo-35w',
    sku: 'CRG-35W',
    nome: 'Carregador duplo USB-C + USB-A',
    capacidade: '35 W',
    categoria: 'carregadores',
    precoCentavos: 8990,
    descricao: 'Duas saídas para carregar o celular e o fone ao mesmo tempo.',
    cores: [CORES.branco, CORES.preto],
    arte: 'carregador',
    personalizavel: false,
    variacao: { nome: 'Cabo', opcoes: ['USB-C para USB-C', 'USB-C para Lightning', 'Sem cabo'] },
  },
  {
    id: 'carregador-inducao-15w',
    sku: 'CRG-IND',
    nome: 'Carregador por indução',
    capacidade: '15 W',
    categoria: 'carregadores',
    precoCentavos: 7990,
    descricao: 'É só apoiar o celular: carrega sem fio, até com capinha fina.',
    cores: [CORES.branco, CORES.preto, CORES.rosa],
    arte: 'carregador-inducao',
    personalizavel: false,
    destaque: 'novo',
  },
  {
    id: 'capinha-silicone',
    sku: 'CAP-SIL',
    nome: 'Capinha de silicone aveludado',
    categoria: 'capinhas',
    precoCentavos: 4990,
    descricao: 'Toque macio por dentro e por fora, com borda que protege a câmera.',
    cores: [CORES.rosa, CORES.roxo, CORES.azul, CORES.verde, CORES.amarelo, CORES.preto],
    arte: 'capinha',
    personalizavel: false,
    destaque: 'mais-vendido',
    variacao: { nome: 'Modelo do celular', opcoes: MODELOS_CELULAR },
  },
  {
    id: 'capinha-transparente',
    sku: 'CAP-TRP',
    nome: 'Capinha transparente anti-impacto',
    categoria: 'capinhas',
    precoCentavos: 3990,
    descricao: 'Deixa a cor do celular aparecer e tem cantos reforçados contra quedas.',
    cores: [CORES.transparente],
    arte: 'capinha',
    personalizavel: false,
    variacao: { nome: 'Modelo do celular', opcoes: MODELOS_CELULAR },
  },
  {
    id: 'capinha-cordao',
    sku: 'CAP-CRD',
    nome: 'Capinha com cordão',
    categoria: 'capinhas',
    precoCentavos: 6990,
    descricao: 'Celular sempre à mão: cordão transversal removível e regulável.',
    cores: [CORES.preto, CORES.rosa, CORES.roxo],
    arte: 'capinha',
    personalizavel: false,
    destaque: 'novo',
    variacao: { nome: 'Modelo do celular', opcoes: MODELOS_CELULAR },
  },
]

export const PRODUTOS: Produto[] = SOMENTE_PERSONALIZAVEIS
  ? TODOS_PRODUTOS.filter((p) => p.personalizavel)
  : TODOS_PRODUTOS

/** Só as categorias com produto na loja: nenhum filtro leva a uma lista vazia. */
export const CATEGORIAS: Categoria[] = TODAS_CATEGORIAS.filter((c) => PRODUTOS.some((p) => p.categoria === c.id))
