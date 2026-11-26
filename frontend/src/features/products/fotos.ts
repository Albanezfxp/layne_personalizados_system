import type { CorProduto, FotoProduto, Produto } from '../../types/produto'

/** Enquadramentos da foto simulada (enquanto o item pronto não tem foto real cadastrada). */
export type Tomada = 'frente' | 'detalhe' | 'ambiente'

export type Slide = { tipo: 'foto'; foto: FotoProduto } | { tipo: 'simulada'; tomada: Tomada; alt: string }

const TOMADAS: Array<{ tomada: Tomada; rotulo: string }> = [
  { tomada: 'frente', rotulo: 'de frente' },
  { tomada: 'detalhe', rotulo: 'detalhe de perto' },
  { tomada: 'ambiente', rotulo: 'no dia a dia' },
]

/** Fotos reais da cor escolhida primeiro, depois as que valem para todas as cores. */
export function fotosDaCor(produto: Produto, cor: CorProduto): FotoProduto[] {
  const fotos = produto.fotos ?? []
  return [...fotos.filter((f) => f.cor === cor.id), ...fotos.filter((f) => !f.cor)]
}

/** O que a galeria mostra: as fotos reais, ou três tomadas simuladas no mesmo enquadramento. */
export function slidesDe(produto: Produto, cor: CorProduto, nome: string): Slide[] {
  const fotos = fotosDaCor(produto, cor)
  if (fotos.length > 0) return fotos.map((foto) => ({ tipo: 'foto', foto }))
  return TOMADAS.map(({ tomada, rotulo }) => ({
    tipo: 'simulada',
    tomada,
    alt: `${nome}, cor ${cor.nome.toLowerCase()}, ${rotulo}`,
  }))
}
