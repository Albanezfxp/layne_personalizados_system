import { useEffect, useMemo, useRef, useState } from 'react'
import type { Produto } from '../../types/produto'
import { areaDe } from './areasImpressao'
import {
  CONTEUDO_VAZIO,
  ESTILO_PADRAO,
  estiloDe,
  montarArte,
  preenchido,
  type Conteudo,
  type EstiloId,
} from './estilosFaceis'
import { criarFaixa, imagemBorrada, impressaoDaPeca, modosDisponiveis, type Lado, type ModoImpressao } from './personalizacao'
import { TAMANHO_MAX_MB, TIPOS_IMAGEM, lerDimensoes, type ImagemPrevia } from './usePersonalizacaoRapida'

export type PassoFacil = 0 | 1 | 2
/** Lados que a pessoa preenche. Na arte 360° vale o conteúdo da frente. */
export type LadoEditavel = 'frente' | 'verso'

export const PASSOS_FACIL = ['Estilo', 'Preencher', 'Cores'] as const

const LIMITE_NOME = 24
const LIMITE_FRASE = 32
const LIMITE_OBSERVACOES = 500

/**
 * Estado da personalização (estilo → preencher → cores). A arte é calculada a partir do que a pessoa
 * preencheu, então a prévia 3D, o carrinho e a arte em alta mostram sempre a mesma coisa. As imagens
 * ficam só no aparelho (URL local) até o checkout.
 */
export function useFluxoFacil(produto: Produto, produtoEscuro: boolean) {
  const impressao = useMemo(
    () => (produto.impressao ? impressaoDaPeca(produto.arte, produto.impressao) : undefined),
    [produto.arte, produto.impressao],
  )
  const modos = impressao ? modosDisponiveis(impressao) : []
  const [modoEscolhido, setModo] = useState<ModoImpressao>('frente-verso')
  const modo: ModoImpressao = modos.includes(modoEscolhido) ? modoEscolhido : (modos[0] ?? 'frente')
  const voltaInteira = modo === 'volta'

  const faixa = useMemo(() => {
    const area = areaDe(produto.arte, impressao)
    return area && impressao ? criarFaixa(produto.arte, area, impressao, voltaInteira) : null
  }, [produto.arte, impressao, voltaInteira])

  const [passo, setPasso] = useState<PassoFacil>(0)
  const [estiloId, setEstilo] = useState<EstiloId>(ESTILO_PADRAO)
  const [corLetras, setCorLetras] = useState<string | null>(null)
  const [conteudo, setConteudo] = useState<Record<LadoEditavel, Conteudo>>({ frente: CONTEUDO_VAZIO, verso: CONTEUDO_VAZIO })
  const [ladoEscolhido, setLado] = useState<LadoEditavel>('frente')
  const lado: LadoEditavel = modo === 'frente-verso' ? ladoEscolhido : 'frente'
  /** "Só a caneca": o item vai liso. Não é um estilo, então nome, frase e foto continuam guardados. */
  const [semArte, setSemArte] = useState(false)
  const [observacoes, setObservacoes] = useState('')
  const [erroFoto, setErroFoto] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(false)

  const urls = useRef(new Set<string>())
  useEffect(() => {
    const ativas = urls.current
    return () => ativas.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  /** Lados que o modo imprime (a identidade estável evita redesenhar a prévia à toa). */
  const ladosImpressos = useMemo<Lado[]>(() => (modo === 'frente-verso' ? ['frente', 'verso'] : [modo]), [modo])

  /** Elementos que vão para a impressão, do fundo para o topo. */
  const elementos = useMemo(() => {
    if (!faixa) return []
    const letras = { corLetras, produtoEscuro }
    return ladosImpressos.flatMap((l) => montarArte(estiloId, conteudo[l === 'verso' ? 'verso' : 'frente'], letras, l, faixa))
  }, [faixa, ladosImpressos, estiloId, corLetras, produtoEscuro, conteudo])

  const estilo = estiloDe(estiloId)
  const atual = conteudo[lado]
  const ladoPreenchido = (l: LadoEditavel) => estilo.espacos.some((e) => preenchido(conteudo[l], e))

  function mudar(alvo: LadoEditavel, parcial: Partial<Conteudo>) {
    setConteudo((c) => ({ ...c, [alvo]: { ...c[alvo], ...parcial } }))
  }

  /** Valida (tipo, tamanho e dimensões) e guarda a foto do lado que está sendo preenchido. */
  async function enviarFoto(arquivo: File) {
    const alvo = lado
    setErroFoto(null)
    if (!TIPOS_IMAGEM.has(arquivo.type)) {
      setErroFoto('Envie uma imagem em PNG ou JPG.')
      return
    }
    if (arquivo.size > TAMANHO_MAX_MB * 1024 * 1024) {
      const mb = (arquivo.size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
      setErroFoto(`Essa imagem tem ${mb} MB. O limite é ${TAMANHO_MAX_MB} MB.`)
      return
    }
    const url = URL.createObjectURL(arquivo)
    setCarregando(true)
    try {
      const { largura, altura } = await lerDimensoes(url)
      urls.current.add(url)
      const foto: ImagemPrevia = { url, nome: arquivo.name, largura, altura }
      mudar(alvo, { foto })
    } catch {
      URL.revokeObjectURL(url)
      setErroFoto('Não conseguimos abrir essa imagem. Tente outro arquivo.')
    } finally {
      setCarregando(false)
    }
  }

  return {
    faixa,
    modos,
    modo,
    definirModo: setModo,
    ladosImpressos,
    elementos,
    passo,
    irPara: setPasso,
    estilo,
    escolherEstilo: (id: EstiloId) => {
      setSemArte(false)
      setEstilo(id)
    },
    semArte,
    escolherSemArte: () => setSemArte(true),
    lado,
    definirLado: (novo: LadoEditavel) => {
      setErroFoto(null)
      setLado(novo)
    },
    ladoPreenchido,
    /** O que está preenchido no lado em edição. */
    conteudo: atual,
    algumPreenchido: ladosImpressos.some((l) => ladoPreenchido(l === 'verso' ? 'verso' : 'frente')),
    definirNome: (nome: string) => mudar(lado, { nome: nome.slice(0, LIMITE_NOME) }),
    definirFrase: (frase: string) => mudar(lado, { frase: frase.slice(0, LIMITE_FRASE) }),
    corLetras,
    letras: { corLetras, produtoEscuro },
    definirCorLetras: setCorLetras,
    enviarFoto,
    removerFoto: () => {
      setErroFoto(null)
      mudar(lado, { foto: null })
    },
    erroFoto,
    carregando,
    /** A foto do lado em edição tem poucos pixels para o tamanho em que será impressa. */
    fotoBorrada: elementos.some(
      (el) => el.tipo === 'imagem' && el.imagem.url === atual.foto?.url && faixa !== null && imagemBorrada(el, faixa),
    ),
    observacoes,
    definirObservacoes: (valor: string) => setObservacoes(valor.slice(0, LIMITE_OBSERVACOES)),
    limites: { nome: LIMITE_NOME, frase: LIMITE_FRASE },
  }
}

export type FluxoFacil = ReturnType<typeof useFluxoFacil>
