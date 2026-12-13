import { useCallback, useEffect, useRef, useState } from 'react'
import type { CorProduto } from '../../types/produto'
import {
  AJUSTES_AUTOMATICOS,
  ESCALA_MAX,
  ESCALA_MIN,
  limitar,
  posicaoPadrao,
  type AjustesEstampa,
  type ElementoEstampa,
  type Posicao,
} from './layoutEstampa'
import { CORES } from './mock/produtos'

export const LIMITE_TEXTO = 20

/* Tintas do texto: o rosa e os pingos da logo, mais o grafite. Amarelo fica de fora (some no branco). */
export const TINTAS: CorProduto[] = [
  CORES.rosa,
  CORES.azul,
  CORES.verde,
  CORES.roxo,
  { id: 'grafite', nome: 'Grafite', hex: '#3D3D3D' },
]

/** A Layne pede a arte em PNG ou JPG. */
export const TIPOS_IMAGEM = new Set(['image/png', 'image/jpeg'])
export const ACEITA_IMAGEM = [...TIPOS_IMAGEM].join(',')
export const TAMANHO_MAX_MB = 10
/** Abaixo disso (no lado maior) a arte tende a sair borrada na área de impressão das canecas. */
export const LADO_MIN_RECOMENDADO = 1000

export interface ImagemPrevia {
  /** URL local (blob) usada só para a prévia; nada é enviado ao servidor aqui. */
  url: string
  nome: string
  largura: number
  altura: number
  /** Só a personalização rápida preenche; no editor o aviso depende do tamanho impresso. */
  baixaResolucao?: boolean
}

export async function lerDimensoes(url: string): Promise<{ largura: number; altura: number }> {
  const img = new Image()
  img.src = url
  await img.decode()
  return { largura: img.naturalWidth, altura: img.naturalHeight }
}

/**
 * Estado da "Personalização rápida" do catálogo: texto, cor da tinta e imagem de prévia.
 * A imagem fica no aparelho (URL local); o envio de verdade acontece no editor/checkout.
 */
export function usePersonalizacaoRapida() {
  const [texto, setTexto] = useState('')
  const [tintaId, setTintaId] = useState(TINTAS[0].id)
  const [imagem, setImagem] = useState<ImagemPrevia | null>(null)
  const [erroImagem, setErroImagem] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [ajustes, setAjustes] = useState<AjustesEstampa>(AJUSTES_AUTOMATICOS)

  const temTexto = texto.trim() !== ''
  const juntos = temTexto && imagem !== null

  const urlAtual = useRef<string | null>(null)
  // Ignora o resultado de uma leitura antiga quando a pessoa troca de arquivo rápido.
  const ultimoPedido = useRef(0)

  const trocarUrl = useCallback((nova: string | null) => {
    if (urlAtual.current) URL.revokeObjectURL(urlAtual.current)
    urlAtual.current = nova
  }, [])

  useEffect(() => () => trocarUrl(null), [trocarUrl])

  async function escolherImagem(arquivo: File) {
    setErroImagem(null)
    if (!TIPOS_IMAGEM.has(arquivo.type)) {
      setErroImagem('Envie uma imagem em PNG ou JPG.')
      return
    }
    if (arquivo.size > TAMANHO_MAX_MB * 1024 * 1024) {
      const mb = (arquivo.size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
      setErroImagem(`Essa imagem tem ${mb} MB. O limite é ${TAMANHO_MAX_MB} MB.`)
      return
    }

    const pedido = ++ultimoPedido.current
    const url = URL.createObjectURL(arquivo)
    setCarregando(true)
    try {
      const { largura, altura } = await lerDimensoes(url)
      if (pedido !== ultimoPedido.current) {
        URL.revokeObjectURL(url)
        return
      }
      trocarUrl(url)
      setImagem({
        url,
        nome: arquivo.name,
        largura,
        altura,
        baixaResolucao: Math.max(largura, altura) < LADO_MIN_RECOMENDADO,
      })
    } catch {
      URL.revokeObjectURL(url)
      if (pedido === ultimoPedido.current) setErroImagem('Não conseguimos abrir essa imagem. Tente outro arquivo.')
    } finally {
      if (pedido === ultimoPedido.current) setCarregando(false)
    }
  }

  function removerImagem() {
    ultimoPedido.current += 1
    trocarUrl(null)
    setImagem(null)
    setErroImagem(null)
    setCarregando(false)
    setAjustes((atual) => ({ ...atual, imagem: null }))
  }

  function limpar() {
    setTexto('')
    setTintaId(TINTAS[0].id)
    removerImagem()
    setAjustes(AJUSTES_AUTOMATICOS)
  }

  /** Posição atual de um elemento (a automática, se a pessoa ainda não mexeu). */
  function posicaoDe(elemento: ElementoEstampa): Posicao {
    return ajustes[elemento] ?? posicaoPadrao(elemento, juntos)
  }

  /** Move e/ou redimensiona um elemento, mantendo o centro dentro da área de impressão. */
  function ajustar(elemento: ElementoEstampa, parcial: Partial<Posicao>) {
    setAjustes((atual) => {
      const novo = { ...(atual[elemento] ?? posicaoPadrao(elemento, juntos)), ...parcial }
      return {
        ...atual,
        [elemento]: {
          x: limitar(novo.x, 0, 1),
          y: limitar(novo.y, 0, 1),
          escala: limitar(novo.escala, ESCALA_MIN, ESCALA_MAX),
        },
      }
    })
  }

  return {
    texto,
    definirTexto: (valor: string) => setTexto(valor.slice(0, LIMITE_TEXTO)),
    tinta: TINTAS.find((t) => t.id === tintaId) ?? TINTAS[0],
    definirTinta: setTintaId,
    imagem,
    erroImagem,
    carregando,
    escolherImagem,
    removerImagem,
    limpar,
    ajustes,
    posicaoDe,
    ajustar,
    centralizar: () => setAjustes(AJUSTES_AUTOMATICOS),
    /** A pessoa mudou posição ou tamanho de algum elemento. */
    ajustado: ajustes.texto !== null || ajustes.imagem !== null,
    temTexto,
    juntos,
    /** Há algo para pré-visualizar (texto ou imagem). */
    ativa: temTexto || imagem !== null,
  }
}

export type PersonalizacaoRapida = ReturnType<typeof usePersonalizacaoRapida>
