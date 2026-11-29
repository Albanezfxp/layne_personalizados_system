import { useRef, useState } from 'react'
import { ESTILO_PADRAO, estiloDe, montarArte, preenchido, type DadosFacil, type EstiloId } from './estilosFaceis'
import type { ElementoArte, Faixa } from './personalizacao'
import type { Personalizacao } from './usePersonalizacao'

export type PassoFacil = 0 | 1 | 2

export const PASSOS_FACIL = ['Estilo', 'Preencher', 'Cores'] as const

const LIMITE_NOME = 24
const LIMITE_FRASE = 32

/**
 * Estado do modo fácil (S4: estilo → preencher → cores). Cada mudança remonta a arte inteira na
 * personalização compartilhada, então a prévia 3D acompanha na hora e o modo livre recebe a arte
 * pronta para ajustes finos.
 */
export function useFluxoFacil(p: Personalizacao, faixa: Faixa | null, opcoes: { produtoEscuro: boolean; aoAplicar?: () => void }) {
  const [passo, setPasso] = useState<PassoFacil>(0)
  const [dados, setDados] = useState<DadosFacil>({
    estilo: ESTILO_PADRAO,
    nome: '',
    frase: '',
    foto: null,
    corLetras: null,
    produtoEscuro: opcoes.produtoEscuro,
  })
  const [erroFoto, setErroFoto] = useState<string | null>(null)
  /** "Só a caneca": o item vai liso. Não é um estilo, então nome, frase e foto continuam guardados. */
  const [semArte, setSemArte] = useState(false)
  const semArteAtual = useRef(semArte)
  /** Lista que o modo fácil aplicou por último: se a da personalização for outra, a arte foi mexida no modo livre. */
  const [aplicada, setAplicada] = useState<ElementoArte[] | null>(null)
  // Cópia síncrona dos dados: a foto chega depois de um await e não pode desfazer o que foi digitado enquanto isso.
  const atuais = useRef(dados)

  function marcarSemArte(valor: boolean) {
    semArteAtual.current = valor
    setSemArte(valor)
  }

  function mudar(parcial: Partial<DadosFacil>) {
    const novos = { ...atuais.current, ...parcial }
    atuais.current = novos
    setDados(novos)
    if (faixa) {
      const { elementos, fundo } = montarArte(novos, faixa)
      setAplicada(p.aplicarArte(elementos, fundo))
      // Sem arte na prévia não há por que girar o produto de volta para a frente.
      if (!semArteAtual.current) opcoes.aoAplicar?.()
    }
  }

  async function enviarFoto(arquivo: File) {
    const foto = await p.abrirImagem(arquivo, setErroFoto)
    if (foto) mudar({ foto })
  }

  const estilo = estiloDe(dados.estilo)
  const algumPreenchido = estilo.espacos.some((e) => preenchido(dados, e))
  const temArteNaTela = p.elementos.length > 0 || p.fundo !== null
  const arteDoLivre = temArteNaTela && p.elementos !== aplicada

  /** A cor do produto mudou: a cor automática das letras acompanha (sem mexer numa arte feita no modo livre). */
  function definirProdutoEscuro(produtoEscuro: boolean) {
    if (produtoEscuro === atuais.current.produtoEscuro) return
    if (arteDoLivre || !algumPreenchido) {
      atuais.current = { ...atuais.current, produtoEscuro }
      setDados(atuais.current)
      return
    }
    mudar({ produtoEscuro })
  }

  return {
    passo,
    definirProdutoEscuro,
    irPara: setPasso,
    dados,
    estilo,
    algumPreenchido,
    semArte,
    escolherSemArte: () => marcarSemArte(true),
    escolherEstilo: (id: EstiloId) => {
      marcarSemArte(false)
      mudar({ estilo: id })
    },
    definirNome: (nome: string) => mudar({ nome: nome.slice(0, LIMITE_NOME) }),
    definirFrase: (frase: string) => mudar({ frase: frase.slice(0, LIMITE_FRASE) }),
    definirCorLetras: (cor: string) => mudar({ corLetras: cor }),
    enviarFoto,
    removerFoto: () => {
      setErroFoto(null)
      mudar({ foto: null })
    },
    erroFoto,
    limites: { nome: LIMITE_NOME, frase: LIMITE_FRASE },
    /** A arte atual veio do modo livre (ou foi editada lá): a próxima mudança aqui a substitui. */
    arteDoLivre,
  }
}

export type FluxoFacil = ReturnType<typeof useFluxoFacil>
