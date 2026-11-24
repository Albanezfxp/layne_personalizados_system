import { useMemo, useState } from 'react'
import type { CategoriaId, Produto } from '../../types/produto'
import { normalizarTexto } from '../../utils/texto'
import { categoriaDe } from './catalogo'

export type Ordem = 'relevancia' | 'menor-preco' | 'maior-preco' | 'nome'

export const OPCOES_ORDEM: ReadonlyArray<{ valor: Ordem; rotulo: string }> = [
  { valor: 'relevancia', rotulo: 'Relevância' },
  { valor: 'menor-preco', rotulo: 'Menor preço' },
  { valor: 'maior-preco', rotulo: 'Maior preço' },
  { valor: 'nome', rotulo: 'Nome (A a Z)' },
]

/** Faixa de preço em centavos: mínimo exclusivo, máximo inclusivo. */
export interface FaixaPreco {
  min: number | null
  max: number | null
}

export interface Filtros {
  busca: string
  categoria: CategoriaId | null
  cores: string[]
  faixaPreco: FaixaPreco
  apenasPersonalizaveis: boolean
  ordem: Ordem
}

const FILTROS_INICIAIS: Filtros = {
  busca: '',
  categoria: null,
  cores: [],
  faixaPreco: { min: null, max: null },
  apenasPersonalizaveis: false,
  ordem: 'relevancia',
}

function textoPesquisavel(produto: Produto): string {
  return normalizarTexto(
    [
      produto.nome,
      produto.capacidade ?? '',
      categoriaDe(produto.categoria).nome,
      produto.descricao,
      produto.sku,
      ...produto.cores.map((cor) => cor.nome),
    ].join(' '),
  )
}

function ordenar(lista: Produto[], ordem: Ordem): Produto[] {
  const copia = [...lista]
  switch (ordem) {
    case 'menor-preco':
      return copia.sort((a, b) => a.precoCentavos - b.precoCentavos)
    case 'maior-preco':
      return copia.sort((a, b) => b.precoCentavos - a.precoCentavos)
    case 'nome':
      return copia.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    default:
      return copia
  }
}

/**
 * Busca, filtros, ordenação e paginação do catálogo, tudo no cliente.
 * A busca ignora acentos e maiúsculas e exige que todas as palavras apareçam
 * (ex.: "caneca rosa", "xicara").
 */
export function useCatalogo(
  produtos: Produto[],
  opcoes: { porPagina?: number; iniciais?: Partial<Filtros> } = {},
) {
  const { porPagina } = opcoes
  // Filtros iniciais (ex.: lidos da URL) valem só na montagem.
  const [filtros, setFiltros] = useState<Filtros>(() => ({ ...FILTROS_INICIAIS, ...opcoes.iniciais }))
  const [pagina, setPagina] = useState(1)

  const indice = useMemo(
    () => new Map(produtos.map((p) => [p.id, textoPesquisavel(p)])),
    [produtos],
  )

  const { resultado, contagem, totalGeral } = useMemo(() => {
    const termos = normalizarTexto(filtros.busca).split(/\s+/).filter(Boolean)
    const { min, max } = filtros.faixaPreco

    const passa = (p: Produto) => {
      const texto = indice.get(p.id) ?? ''
      if (!termos.every((termo) => texto.includes(termo))) return false
      if (filtros.cores.length > 0 && !p.cores.some((cor) => filtros.cores.includes(cor.id))) return false
      if (min !== null && p.precoCentavos <= min) return false
      if (max !== null && p.precoCentavos > max) return false
      if (filtros.apenasPersonalizaveis && !p.personalizavel) return false
      return true
    }

    // Contagem por categoria considera os demais filtros, mas não a própria categoria.
    const semCategoria = produtos.filter(passa)
    const porCategoria = new Map<CategoriaId, number>()
    for (const p of semCategoria) porCategoria.set(p.categoria, (porCategoria.get(p.categoria) ?? 0) + 1)

    const filtrados = filtros.categoria
      ? semCategoria.filter((p) => p.categoria === filtros.categoria)
      : semCategoria

    return {
      resultado: ordenar(filtrados, filtros.ordem),
      contagem: porCategoria,
      totalGeral: semCategoria.length,
    }
  }, [produtos, indice, filtros])

  function atualizar(parcial: Partial<Filtros>) {
    setFiltros((atual) => ({ ...atual, ...parcial }))
    setPagina(1)
  }

  const totalPaginas = porPagina ? Math.max(1, Math.ceil(resultado.length / porPagina)) : 1
  const paginaAtual = Math.min(pagina, totalPaginas)
  const itensPagina = porPagina
    ? resultado.slice((paginaAtual - 1) * porPagina, paginaAtual * porPagina)
    : resultado

  const filtrosAtivos =
    (filtros.categoria ? 1 : 0) +
    filtros.cores.length +
    (filtros.faixaPreco.min !== null || filtros.faixaPreco.max !== null ? 1 : 0) +
    (filtros.apenasPersonalizaveis ? 1 : 0)

  return {
    busca: filtros.busca,
    categoria: filtros.categoria,
    cores: filtros.cores,
    faixaPreco: filtros.faixaPreco,
    apenasPersonalizaveis: filtros.apenasPersonalizaveis,
    ordem: filtros.ordem,

    definirBusca: (busca: string) => atualizar({ busca }),
    definirCategoria: (categoria: CategoriaId | null) => atualizar({ categoria }),
    definirFaixaPreco: (faixaPreco: FaixaPreco) => atualizar({ faixaPreco }),
    definirApenasPersonalizaveis: (apenasPersonalizaveis: boolean) => atualizar({ apenasPersonalizaveis }),
    definirOrdem: (ordem: Ordem) => atualizar({ ordem }),
    alternarCor: (id: string) => {
      setFiltros((atual) => ({
        ...atual,
        cores: atual.cores.includes(id) ? atual.cores.filter((c) => c !== id) : [...atual.cores, id],
      }))
      setPagina(1)
    },
    limparFiltros: () => {
      setFiltros((atual) => ({ ...FILTROS_INICIAIS, ordem: atual.ordem }))
      setPagina(1)
    },

    resultado,
    total: resultado.length,
    /** Total com busca e filtros, sem considerar a categoria (rótulo "Todos"). */
    totalGeral,
    contagemCategoria: (id: CategoriaId) => contagem.get(id) ?? 0,
    filtrosAtivos,

    pagina: paginaAtual,
    totalPaginas,
    irParaPagina: (numero: number) => setPagina(Math.min(Math.max(1, numero), totalPaginas)),
    itensPagina,
  }
}

export type Catalogo = ReturnType<typeof useCatalogo>
