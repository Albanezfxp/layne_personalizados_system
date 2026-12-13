import { createContext } from 'react'
import type { Usuario } from './authService'

export interface AuthContextValor {
  usuario: Usuario | null
  carregando: boolean
  /** `/auth/me` pendente, mas este aparelho tinha sessão: o painel pode montar enquanto confirma. */
  sessaoProvavel: boolean
  login: (email: string, senha: string, manter?: boolean) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValor | null>(null)
