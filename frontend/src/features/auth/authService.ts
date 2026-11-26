import { api } from '../../lib/api'

export interface Usuario {
  email: string
}

interface RespostaSessao {
  usuario: Usuario
}

// O token vive só no cookie httpOnly (layne_admin_token); o JS nunca o lê.
export async function login(email: string, senha: string, manter = false): Promise<Usuario> {
  const r = await api<RespostaSessao>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, senha, manter }),
  })
  return r.usuario
}

export async function logout(): Promise<void> {
  await api<void>('/auth/logout', { method: 'POST' })
}

export async function me(): Promise<Usuario> {
  const r = await api<RespostaSessao>('/auth/me')
  return r.usuario
}
