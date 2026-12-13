import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ErroApi, EVENTO_SESSAO_EXPIRADA } from '../../lib/api'
import { limparDadosDoPainel } from '../admin/cacheDados'
import * as authService from './authService'
import type { Usuario } from './authService'
import { AuthContext } from './contexto'
import { apagarDicaDeSessao, gravarDicaDeSessao, temDicaDeSessao } from './dicaSessao'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)
  // Lida uma vez, na abertura do app: depois da resposta quem vale é `usuario`.
  const [haviaSessao] = useState(temDicaDeSessao)
  // Avança a cada login, logout ou expiração; um `/me` pedido antes disso é ignorado.
  const versaoSessao = useRef(0)

  useEffect(() => {
    let ativo = true
    const versao = versaoSessao.current
    const vale = () => ativo && versao === versaoSessao.current
    authService
      .me()
      .then((u) => {
        if (!vale()) return
        gravarDicaDeSessao()
        setUsuario(u)
      })
      .catch((erro: unknown) => {
        if (!vale()) return
        // Falha de rede ou do servidor não diz que a sessão acabou: a marca fica.
        if (erro instanceof ErroApi && erro.status === 401) apagarDicaDeSessao()
        limparDadosDoPainel()
        setUsuario(null)
      })
      .finally(() => ativo && setCarregando(false))
    return () => {
      ativo = false
    }
  }, [])

  // Qualquer 401 em rota admin derruba a sessão local; RotaProtegida redireciona ao login.
  useEffect(() => {
    const expirou = () => {
      versaoSessao.current++
      apagarDicaDeSessao()
      limparDadosDoPainel()
      setUsuario(null)
      // A resposta já veio: não há por que esperar um `/me` ainda pendente.
      setCarregando(false)
    }
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, expirou)
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, expirou)
  }, [])

  const login = useCallback(async (email: string, senha: string, manter = false) => {
    const u = await authService.login(email, senha, manter)
    versaoSessao.current++
    // Nada do que ficou na memória passa para a nova sessão.
    limparDadosDoPainel()
    gravarDicaDeSessao()
    setUsuario(u)
    setCarregando(false)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      versaoSessao.current++
      apagarDicaDeSessao()
      limparDadosDoPainel()
      setUsuario(null)
      setCarregando(false)
    }
  }, [])

  const sessaoProvavel = carregando && haviaSessao
  const valor = useMemo(
    () => ({ usuario, carregando, sessaoProvavel, login, logout }),
    [usuario, carregando, sessaoProvavel, login, logout],
  )
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
