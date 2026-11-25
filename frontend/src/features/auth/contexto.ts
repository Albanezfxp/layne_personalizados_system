import { createContext } from 'react'
import type { Usuario } from './authService'

export interface AuthContextValor {
  usuario: Usuario | null
  carregando: boolean
  login: (email: string, senha: string, manter?: boolean) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValor | null>(null)
