import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { EVENTO_SESSAO_EXPIRADA } from '../../lib/api'
import * as authService from './authService'
import type { Usuario } from './authService'
import { AuthContext } from './contexto'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let ativo = true
    authService
      .me()
      .then((u) => ativo && setUsuario(u))
      .catch(() => ativo && setUsuario(null))
      .finally(() => ativo && setCarregando(false))
    return () => {
      ativo = false
    }
  }, [])

  // Qualquer 401 em rota admin derruba a sessão local; RotaProtegida redireciona ao login.
  useEffect(() => {
    const expirou = () => setUsuario(null)
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, expirou)
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, expirou)
  }, [])

  const login = useCallback(async (email: string, senha: string, manter = false) => {
    setUsuario(await authService.login(email, senha, manter))
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setUsuario(null)
    }
  }, [])

  const valor = useMemo(() => ({ usuario, carregando, login, logout }), [usuario, carregando, login, logout])
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
