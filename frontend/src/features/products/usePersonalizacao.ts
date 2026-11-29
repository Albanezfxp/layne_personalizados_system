import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ESCALA_INICIAL,
  LIMITE_TEXTO_ELEMENTO,
  TAMANHO_MIN_FRACAO,
  adaptarAoModo,
  escalaCheia,
  fundoBorrado,
  imagemBorrada,
  ladosDoModo,
  temConteudo,
  type ElementoArte,
  type ElementoImagem,
  type ElementoTexto,
  type Faixa,
  type Fundo,
  type Lado,
  type ModoImpressao,
} from './personalizacao'
import {
  TAMANHO_MAX_MB,
  TINTAS,
  TIPOS_IMAGEM,
  lerDimensoes,
  type ImagemPrevia,
} from './usePersonalizacaoRapida'

/** Campos editáveis (os de texto são ignorados em imagens). */
type Parcial = Partial<Pick<ElementoTexto, 'lado' | 'x' | 'y' | 'escala' | 'rotacao' | 'texto' | 'fonte' | 'cor'>>

export type AcaoOrdem = 'topo' | 'subir' | 'descer' | 'fundo'

/** Elemento ainda sem id (o hook gera os ids ao aplicar uma arte pronta). */
export type NovoElemento = Omit<ElementoTexto, 'id'> | Omit<ElementoImagem, 'id'>

function limitar(valor: number, min: number, max: number) {
  return Math.min(max, Math.max(min, valor))
}

/** Novo elemento entra levemente deslocado para não cobrir o anterior. */
function posicaoInicial(quantidadeNoLado: number) {
  // 1º elemento no alto (como o coração do layout), os seguintes descendo.
  const passo = (quantidadeNoLado % 4) * 0.18
  return { x: 0.5, y: limitar(0.33 + passo, 0.15, 0.87) }
}

/**
 * Estado da personalização detalhada da página do produto: modo de impressão (frente, verso,
 * frente e verso ou 360°), quantos textos e imagens a pessoa quiser em cada lado, ordem de
 * empilhamento, fundo e observações. A ordem do array é a ordem de desenho:
 * o último fica por cima. As imagens ficam só no aparelho (URL local) até o checkout.
 */
export function usePersonalizacao(faixa: Faixa | null) {
  const [modo, setModo] = useState<ModoImpressao>('frente')
  const [elementos, setElementos] = useState<ElementoArte[]>([])
  const [fundo, setFundo] = useState<Fundo | null>(null)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  const [erroImagem, setErroImagem] = useState<string | null>(null)
  const [erroFundo, setErroFundo] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)
  const [observacoes, setObservacoes] = useState('')

  const proximoId = useRef(0)
  // As URLs das imagens só são liberadas ao sair da página: o modo fácil e o livre podem usar a mesma foto.
  const urls = useRef(new Set<string>())

  useEffect(() => {
    const ativas = urls.current
    return () => ativas.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  // Identidades estáveis: o visualizador 3D só redesenha a arte quando elas mudam de verdade.
  const ladosImpressos = useMemo(() => ladosDoModo(modo), [modo])
  const selecionado = elementos.find((el) => el.id === selecionadoId) ?? null

  function novoId() {
    proximoId.current += 1
    return `el-${proximoId.current}`
  }

  /** Lado onde um elemento novo entra: o que a pessoa está vendo, se for impresso. */
  function ladoDestino(ladoVisivel: Lado): Lado {
    return ladosImpressos.includes(ladoVisivel) ? ladoVisivel : ladosImpressos[0]
  }

  function contarNoLado(lado: Lado) {
    return elementos.filter((el) => el.lado === lado).length
  }

  /** Limita o tamanho a 5%–100% da área de impressão (o texto que cresce além disso encolhe sozinho). */
  function ajustarEscala(el: ElementoArte): ElementoArte {
    if (!faixa) return el
    const cheia = escalaCheia(el, faixa)
    return { ...el, escala: limitar(el.escala, cheia * TAMANHO_MIN_FRACAO, cheia) }
  }

  function definirModo(novo: ModoImpressao) {
    if (novo === modo) return
    setModo(novo)
    if (faixa) setElementos((atual) => adaptarAoModo(faixa, atual, novo).map(ajustarEscala))
  }

  function adicionarTexto(ladoVisivel: Lado) {
    const lado = ladoDestino(ladoVisivel)
    const id = novoId()
    setElementos((atual) => [
      ...atual,
      {
        id,
        tipo: 'texto',
        lado,
        ...posicaoInicial(contarNoLado(lado)),
        escala: ESCALA_INICIAL.texto,
        rotacao: 0,
        texto: '',
        fonte: 'montserrat',
        cor: TINTAS[TINTAS.length - 1].hex,
      },
    ])
    setSelecionadoId(id)
    return id
  }

  /** Valida e abre uma imagem (tipo, tamanho e dimensões); devolve `null` e preenche o erro se falhar. */
  async function abrirImagem(arquivo: File, definirErro: (erro: string | null) => void): Promise<ImagemPrevia | null> {
    definirErro(null)
    if (!TIPOS_IMAGEM.has(arquivo.type)) {
      definirErro('Envie uma imagem em PNG ou JPG.')
      return null
    }
    if (arquivo.size > TAMANHO_MAX_MB * 1024 * 1024) {
      const mb = (arquivo.size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
      definirErro(`Essa imagem tem ${mb} MB. O limite é ${TAMANHO_MAX_MB} MB.`)
      return null
    }

    const url = URL.createObjectURL(arquivo)
    setCarregando(true)
    try {
      const { largura, altura } = await lerDimensoes(url)
      urls.current.add(url)
      return { url, nome: arquivo.name, largura, altura }
    } catch {
      URL.revokeObjectURL(url)
      definirErro('Não conseguimos abrir essa imagem. Tente outro arquivo.')
      return null
    } finally {
      setCarregando(false)
    }
  }

  async function adicionarImagem(arquivo: File, ladoVisivel: Lado) {
    const imagem = await abrirImagem(arquivo, setErroImagem)
    if (!imagem) return
    const lado = ladoDestino(ladoVisivel)
    const id = novoId()
    setElementos((atual) => [
      ...atual,
      ajustarEscala({
        id,
        tipo: 'imagem',
        lado,
        ...posicaoInicial(atual.filter((el) => el.lado === lado).length),
        escala: ESCALA_INICIAL.imagem,
        rotacao: 0,
        imagem,
      }),
    ])
    setSelecionadoId(id)
  }

  function atualizar(id: string, parcial: Parcial) {
    setElementos((atual) =>
      atual.map((el) => {
        if (el.id !== id) return el
        const { texto, fonte, cor, ...comum } = parcial
        const novo: ElementoArte =
          el.tipo === 'texto'
            ? { ...el, ...comum, ...(texto !== undefined && { texto }), ...(fonte && { fonte }), ...(cor && { cor }) }
            : { ...el, ...comum }
        novo.x = limitar(novo.x, 0, 1)
        novo.y = limitar(novo.y, 0, 1)
        novo.rotacao = limitar(novo.rotacao, -180, 180)
        if (novo.tipo === 'texto') novo.texto = novo.texto.slice(0, LIMITE_TEXTO_ELEMENTO)
        return ajustarEscala(novo)
      }),
    )
  }

  function remover(id: string) {
    setElementos((atual) => atual.filter((el) => el.id !== id))
    setSelecionadoId((atual) => (atual === id ? null : atual))
  }

  /** Muda a ordem de empilhamento: o que está depois no array aparece por cima. */
  function ordenar(id: string, acao: AcaoOrdem) {
    setElementos((atual) => {
      const i = atual.findIndex((el) => el.id === id)
      if (i < 0) return atual
      const resto = atual.filter((el) => el.id !== id)
      const destino = { topo: resto.length, fundo: 0, subir: i + 1, descer: i - 1 }[acao]
      resto.splice(limitar(destino, 0, resto.length), 0, atual[i])
      return resto
    })
  }

  /* ---------- Fundo ---------- */

  function definirFundoCor(cor: string) {
    setFundo({ tipo: 'cor', cor })
  }

  async function definirFundoImagem(arquivo: File) {
    const imagem = await abrirImagem(arquivo, setErroFundo)
    if (!imagem) return
    setFundo({ tipo: 'imagem', imagem })
  }

  function removerFundo() {
    setErroFundo(null)
    setFundo(null)
  }

  /**
   * Troca a arte inteira de uma vez (modo fácil): imprime só na frente, com estes elementos e fundo.
   * Devolve a lista aplicada, para quem chamou saber se ela foi editada depois.
   */
  function aplicarArte(novos: NovoElemento[], novoFundo: Fundo | null): ElementoArte[] {
    const lista = novos.map((el) => ajustarEscala({ ...el, id: novoId() } as ElementoArte))
    setModo('frente')
    setElementos(lista)
    setFundo(novoFundo)
    setSelecionadoId(null)
    setErroImagem(null)
    setErroFundo(null)
    return lista
  }

  /** Elementos que vão para a impressão (lado impresso e com conteúdo), do fundo para o topo. */
  const impressos = useMemo(
    () => elementos.filter((el) => ladosImpressos.includes(el.lado) && temConteudo(el)),
    [elementos, ladosImpressos],
  )

  return {
    modo,
    definirModo,
    ladosImpressos,
    elementos,
    impressos,
    selecionado,
    selecionar: setSelecionadoId,
    adicionarTexto,
    adicionarImagem,
    atualizar,
    remover,
    ordenar,
    fundo,
    definirFundoCor,
    definirFundoImagem,
    removerFundo,
    aplicarArte,
    abrirImagem,
    erroImagem,
    erroFundo,
    carregando,
    observacoes,
    definirObservacoes: (valor: string) => setObservacoes(valor.slice(0, 500)),
    /** A imagem tem poucos pixels para o tamanho em que está. */
    imagemBorrada: (el: ElementoImagem) => faixa !== null && imagemBorrada(el, faixa),
    /** A imagem de fundo tem poucos pixels para cobrir a área impressa. */
    fundoBorrado: faixa !== null && fundo?.tipo === 'imagem' && fundoBorrado(fundo.imagem, faixa, ladosImpressos),
    /** Algum elemento está num lado que o modo atual não imprime. */
    foraDaImpressao: (el: ElementoArte) => !ladosImpressos.includes(el.lado),
  }
}

export type Personalizacao = ReturnType<typeof usePersonalizacao>
