import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ErroApi } from '../../lib/api'
import { atualizarComPrefixo, CHAVES, descartarRespostasPendentes, invalidar, invalidarComPrefixo, PREFIXO_VISAO_GERAL } from './cacheDados'
import { DialogoSenha } from './components/DialogoSenha'
import type { VisaoGeral } from './tipos'
import type { PainelFrete } from './useFretePainel'
import { ValoresContext } from './ValoresContext'

const ROTA = '/auth/proprietario'

interface Situacao {
  configurado: boolean
  autorizado: boolean
  segundosRestantes: number
}

/** Tira do que está guardado na memória tudo que é só do proprietário. */
function mascararGuardado() {
  atualizarComPrefixo<VisaoGeral>(PREFIXO_VISAO_GERAL, (visao) => ({
    ...visao,
    valoresBloqueados: true,
    indicadores: visao.indicadores.map((i) => (i.formato === 'moeda' ? { ...i, valor: null, apoio: '' } : i)),
    // Os gráficos não são desenhados trancados: o zero só ocupa o lugar do número apagado.
    vendas: { ...visao.vendas, pontos: visao.vendas.pontos.map((p) => ({ ...p, valorCentavos: 0 })) },
    maisVendidos: visao.maisVendidos.map((p) => ({ ...p, valorCentavos: null })),
  }))
  atualizarComPrefixo<PainelFrete>(CHAVES.frete, (painel) => ({
    ...painel,
    resumo: { ...painel.resumo, freteArrecadado: null },
  }))
}

/**
 * Valores só do proprietário (faturamento, ticket médio, totais). O backend é quem decide o que
 * devolve; aqui ficam o pedido da senha, o prazo da autorização e a limpeza do que já chegou.
 */
export function ValoresProvider({ children }: { children: ReactNode }) {
  const [configurado, setConfigurado] = useState(true)
  /** Quando a autorização vence (ms); null = trancado. */
  const [vence, setVence] = useState<number | null>(null)
  /** O mesmo valor, para as funções assíncronas. */
  const venceRef = useRef<number | null>(null)
  const [dialogo, setDialogo] = useState(false)
  const [aviso, setAviso] = useState('')
  /** Avança ao destravar e ao trancar: uma consulta de situação pedida antes não vale mais. */
  const versao = useRef(0)
  const focarOcultar = useRef(false)

  const definirVence = useCallback((quando: number | null) => {
    venceRef.current = quando
    setVence(quando)
  }, [])

  const trancarTela = useCallback(() => {
    versao.current++
    definirVence(null)
    // O que já foi pedido com a autorização não pode voltar para a tela.
    descartarRespostasPendentes()
    mascararGuardado()
  }, [definirVence])

  const recarregarValores = useCallback(() => {
    descartarRespostasPendentes()
    invalidarComPrefixo(PREFIXO_VISAO_GERAL)
    invalidar(CHAVES.frete)
  }, [])

  const consultar = useCallback(async () => {
    const daVez = versao.current
    try {
      const s = await api<Situacao>(ROTA)
      if (daVez !== versao.current) return
      setConfigurado(s.configurado)
      if (s.autorizado) definirVence(Date.now() + s.segundosRestantes * 1000)
      // Venceu ou foi ocultado em outra aba.
      else if (venceRef.current !== null) trancarTela()
    } catch {
      // Sem resposta, a tela continua como está: trancada até que se saiba o contrário.
    }
  }, [definirVence, trancarTela])

  useEffect(() => {
    void consultar()
    const aoVoltar = () => {
      if (!document.hidden) void consultar()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [consultar])

  useEffect(() => {
    if (vence === null) return
    const espera = window.setTimeout(() => {
      trancarTela()
      setAviso('A autorização venceu: valores ocultos.')
    }, Math.max(0, vence - Date.now()))
    return () => window.clearTimeout(espera)
  }, [vence, trancarTela])

  // O botão que abriu o diálogo some com o desbloqueio: o foco vai para "Ocultar valores".
  // Este efeito roda depois do que fecha o diálogo (os dos filhos vêm antes).
  useEffect(() => {
    if (dialogo || !focarOcultar.current) return
    focarOcultar.current = false
    document.getElementById('ocultar-valores')?.focus()
  }, [dialogo])

  const pedirSenha = useCallback(() => {
    setDialogo(true)
    void consultar()
  }, [consultar])

  const fechar = useCallback(() => setDialogo(false), [])

  const destravar = useCallback(
    async (senha: string) => {
      try {
        const s = await api<Situacao>(ROTA, { method: 'POST', body: JSON.stringify({ senha }) })
        versao.current++
        definirVence(Date.now() + s.segundosRestantes * 1000)
        setDialogo(false)
        setAviso(`Valores liberados por ${Math.round(s.segundosRestantes / 60)} minutos.`)
        recarregarValores()
        focarOcultar.current = true
      } catch (erro) {
        if (erro instanceof ErroApi && erro.status === 503) setConfigurado(false)
        throw erro
      }
    },
    [definirVence, recarregarValores],
  )

  const ocultar = useCallback(async () => {
    trancarTela()
    setAviso('Valores ocultos.')
    try {
      await api<void>(ROTA, { method: 'DELETE' })
      // Uma busca feita antes de o cookie ser apagado pode ter trazido os valores.
      descartarRespostasPendentes()
      mascararGuardado()
    } catch {
      setAviso('Os valores saíram da tela, mas o servidor não confirmou. Saia do painel para encerrar.')
    }
  }, [trancarTela])

  const liberado = vence !== null
  const valor = useMemo(
    () => ({ liberado, pedirSenha, ocultar: () => void ocultar() }),
    [liberado, pedirSenha, ocultar],
  )

  return (
    <ValoresContext.Provider value={valor}>
      {children}
      <p className="sr-only" role="status">
        {aviso}
      </p>
      <DialogoSenha aberto={dialogo} configurado={configurado} onFechar={fechar} onEnviar={destravar} />
    </ValoresContext.Provider>
  )
}
