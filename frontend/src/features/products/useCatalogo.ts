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
 * Busca, filtros e ordenação do catálogo, tudo no cliente.
 * A busca ignora acentos e maiúsculas e exige que todas as palavras apareçam
 * (ex.: "caneca rosa", "xicara").
 */
export function useCatalogo(produtos: Produto[], opcoes: { iniciais?: Partial<Filtros> } = {}) {
  // Filtros iniciais (ex.: lidos da URL) valem só na montagem.
  const [filtros, setFiltros] = useState<Filtros>(() => ({ ...FILTROS_INICIAIS, ...opcoes.iniciais }))

  const indice = useMemo(
    () => new Map(produtos.map((p) => [p.id, textoPesquisavel(p)])),
    [produtos],
  )

  const resultado = useMemo(() => {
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

    const filtrados = produtos.filter((p) => (!filtros.categoria || p.categoria === filtros.categoria) && passa(p))

    return ordenar(filtrados, filtros.ordem)
  }, [produtos, indice, filtros])

  function atualizar(parcial: Partial<Filtros>) {
    setFiltros((atual) => ({ ...atual, ...parcial }))
  }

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
    },
    limparFiltros: () => {
      setFiltros((atual) => ({ ...FILTROS_INICIAIS, ordem: atual.ordem }))
    },

    resultado,
    total: resultado.length,
  }
}

export type Catalogo = ReturnType<typeof useCatalogo>
