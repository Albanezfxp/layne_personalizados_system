import { useEffect, useSyncExternalStore } from 'react'
import { api } from '../../lib/api'
import type {
  AcentoCategoria,
  Categoria,
  CategoriaId,
  CorProduto,
  Destaque,
  EspecImpressao,
  Produto,
  TipoArte,
  VarianteProduto,
} from '../../types/produto'
import { PRODUTOS, SOMENTE_PERSONALIZAVEIS, TODAS_CATEGORIAS } from './mock/produtos'

/*
 * Catálogo da loja. Começa com o catálogo fixo (mock/produtos.ts) e, ao abrir o site, busca
 * `GET /catalog`: o que a Layne edita no painel (nome, preço, estoque, destaque, "Na loja") vem
 * do banco. A mescla é pelo SKU:
 * - produto no banco e no catálogo fixo: dados do banco; as fotos continuam vindo do código;
 * - só no banco: entra como veio;
 * - só no catálogo fixo: continua aparecendo (vira registro no banco quando editado no painel),
 *   a não ser que esteja oculto no banco.
 * Se a API não responder, a loja segue com o catálogo fixo.
 */

interface CategoriaApi {
  id: string
  nome: string
  acento: string
}

interface ProdutoApi {
  id: string
  sku: string
  nome: string
  capacidade?: string
  categoria: string
  precoCentavos: number
  descricao: string
  cores: CorProduto[]
  arte: string
  personalizavel: boolean
  sobDemanda?: boolean
  areaImpressao?: string
  printSpec?: { larguraMm: number; alturaMm: number; modo: string; tecnica: string; espelhar: boolean }
  destaque?: Destaque
  variacao?: { nome: string; opcoes: string[] }
  variantes: VarianteProduto[]
}

export interface RespostaCatalogo {
  categorias: CategoriaApi[]
  produtos: ProdutoApi[]
  /** SKUs e slugs dos produtos ocultos no painel. */
  ocultos?: string[]
}

export interface Catalogo {
  produtos: Produto[]
  categorias: Categoria[]
  /** 'fixo' até a resposta do banco chegar (ou se ela falhar). */
  origem: 'fixo' | 'banco'
}

const MODOS: EspecImpressao['modo'][] = ['VOLTA', 'FRENTE', 'FRENTE_VERSO', 'PECA_INTEIRA']
const TECNICAS: EspecImpressao['tecnica'][] = ['SUBLIMACAO', 'DTF', 'LASER']
const ACENTOS: AcentoCategoria[] = ['azul', 'verde', 'roxo', 'amarelo', 'neutro']

function impressaoDe(spec: ProdutoApi['printSpec']): EspecImpressao | undefined {
  if (!spec) return undefined
  const modo = MODOS.find((m) => m === spec.modo)
  const tecnica = TECNICAS.find((t) => t === spec.tecnica)
  if (!modo || !tecnica) return undefined
  return { larguraMm: spec.larguraMm, alturaMm: spec.alturaMm, modo, tecnica, espelhar: spec.espelhar }
}

/** Categorias só com produto: nenhum filtro leva a uma lista vazia. */
function categoriasCom(produtos: Produto[], categorias: Categoria[]): Categoria[] {
  const usadas = new Set(produtos.map((p) => p.categoria))
  return categorias.filter((c) => usadas.has(c.id))
}

/** Junta a resposta do banco com o catálogo fixo (função pura, regras no topo do arquivo). */
export function mesclarCatalogo(resposta: RespostaCatalogo, fixos: Produto[] = PRODUTOS): Catalogo {
  const fixoPorSku = new Map(fixos.map((p) => [p.sku, p]))
  const ocultos = new Set(resposta.ocultos ?? [])

  const doBanco: Produto[] = resposta.produtos
    // Sem cor ativa não há o que comprar.
    .filter((p) => p.cores.length > 0)
    .filter((p) => !SOMENTE_PERSONALIZAVEIS || p.personalizavel)
    .map((p) => {
      const fixo = fixoPorSku.get(p.sku)
      return {
        id: p.id,
        sku: p.sku,
        nome: p.nome,
        capacidade: p.capacidade,
        categoria: p.categoria as CategoriaId,
        precoCentavos: p.precoCentavos,
        descricao: p.descricao,
        cores: p.cores,
        arte: p.arte as TipoArte,
        personalizavel: p.personalizavel,
        sobDemanda: p.sobDemanda ?? false,
        areaImpressao: p.areaImpressao,
        impressao: impressaoDe(p.printSpec) ?? fixo?.impressao,
        destaque: p.destaque,
        variacao: p.variacao,
        fotos: fixo?.fotos,
        variantes: p.variantes,
      }
    })

  const noBanco = new Set(resposta.produtos.flatMap((p) => [p.sku, p.id]))
  const soNoFixo = fixos.filter(
    (p) => !noBanco.has(p.sku) && !noBanco.has(p.id) && !ocultos.has(p.sku) && !ocultos.has(p.id),
  )
  const produtos = [...doBanco, ...soNoFixo]

  const categoriasBanco: Categoria[] = resposta.categorias.map((c) => ({
    id: c.id as CategoriaId,
    nome: c.nome,
    acento: ACENTOS.find((a) => a === c.acento) ?? 'neutro',
  }))
  return {
    produtos,
    categorias: categoriasCom(produtos, categoriasBanco.length ? categoriasBanco : TODAS_CATEGORIAS),
    origem: 'banco',
  }
}

/* ---------- Estado compartilhado (uma busca por visita) ---------- */

let atual: Catalogo = {
  produtos: PRODUTOS,
  categorias: categoriasCom(PRODUTOS, TODAS_CATEGORIAS),
  origem: 'fixo',
}
let pronto = false
let busca: Promise<void> | null = null
/** Situação da busca no banco: `pronto` só diz que a loja já pode abrir. */
let resposta: 'pendente' | 'ok' | 'falhou' = 'pendente'
const assinantes = new Set<() => void>()

function avisar() {
  assinantes.forEach((a) => a())
}

function publicar(novo: Catalogo) {
  atual = novo
  pronto = true
  avisar()
}

/** Quanto a loja espera o banco antes de abrir com o catálogo fixo. */
const ESPERA_MAXIMA_MS = 3000

/**
 * Busca o catálogo do banco uma vez. Se falhar ou passar de ESPERA_MAXIMA_MS, a loja abre com o
 * catálogo fixo; uma resposta que chegue depois disso ainda atualiza a vitrine.
 */
export function carregarCatalogo(): Promise<void> {
  busca ??= new Promise<void>((resolve) => {
    const limite = setTimeout(() => {
      if (!pronto) publicar({ ...atual, origem: 'fixo' })
      resolve()
    }, ESPERA_MAXIMA_MS)
    api<RespostaCatalogo>('/catalog')
      .then((corpo) => {
        const novo = mesclarCatalogo(corpo)
        resposta = 'ok'
        publicar(novo)
      })
      .catch(() => {
        resposta = 'falhou'
        if (!pronto) publicar({ ...atual, origem: 'fixo' })
        else avisar()
      })
      .finally(() => {
        clearTimeout(limite)
        resolve()
      })
  })
  return busca
}

/** Nova tentativa depois de uma busca que falhou. */
export function recarregarCatalogo() {
  if (resposta !== 'falhou') return
  resposta = 'pendente'
  busca = null
  avisar()
  void carregarCatalogo()
}

function assinar(fn: () => void) {
  assinantes.add(fn)
  return () => assinantes.delete(fn)
}

/** Leitura fora de componentes (ex.: nome da categoria). */
export const catalogoAtual = () => atual

/** Catálogo da loja; `pronto` vira true quando o banco respondeu, falhou ou passou da espera máxima. */
export function useCatalogoVivo(): Catalogo & { pronto: boolean; resposta: typeof resposta } {
  const catalogo = useSyncExternalStore(assinar, () => atual)
  const carregado = useSyncExternalStore(assinar, () => pronto)
  const situacao = useSyncExternalStore(assinar, () => resposta)
  useEffect(() => {
    void carregarCatalogo()
  }, [])
  return { ...catalogo, pronto: carregado, resposta: situacao }
}

/**
 * Unidades disponíveis da cor (e da opção, quando informada). null = sem controle de estoque:
 * produto sob demanda, produto que ainda só existe no catálogo fixo ou combinação que o banco não conhece.
 */
export function estoqueDe(produto: Produto, corId: string, opcao?: string | null): number | null {
  if (produto.sobDemanda) return null
  const candidatas = produto.variantes?.filter(
    (v) => v.corId === corId && (opcao === undefined || opcao === null || v.opcao === opcao),
  )
  if (!candidatas || candidatas.length === 0) return null
  return candidatas.reduce((total, v) => total + Math.max(0, v.estoque), 0)
}

/** Cor em que o produto abre: a primeira com estoque; com todas esgotadas, a primeira. */
export function corInicial(produto: Produto): CorProduto {
  return produto.cores.find((c) => estoqueDe(produto, c.id) !== 0) ?? produto.cores[0]
}

/** Variante do banco para a cor e a opção escolhidas (null em produto só do catálogo fixo). */
export function varianteDe(produto: Produto, corId: string, opcao?: string | null): VarianteProduto | null {
  return produto.variantes?.find((v) => v.corId === corId && (v.opcao ?? null) === (opcao ?? null)) ?? null
}
