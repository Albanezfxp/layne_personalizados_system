import { api, marcarNovaSessao } from '../../lib/api'

export interface Usuario {
  email: string
}

interface RespostaSessao {
  usuario: Usuario
}

/** `/auth/me` em andamento. Só existe enquanto está pendente: não é cache. */
let meEmAndamento: Promise<Usuario> | null = null

// O token vive só no cookie httpOnly (layne_admin_token); o JS nunca o lê.
export async function login(email: string, senha: string, manter = false): Promise<Usuario> {
  const r = await api<RespostaSessao>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, senha, manter }),
  })
  // Um `/me` ou um 401 anterior ao login não vale para a nova sessão.
  meEmAndamento = null
  marcarNovaSessao()
  return r.usuario
}

export async function logout(): Promise<void> {
  try {
    await api<void>('/auth/logout', { method: 'POST' })
  } finally {
    meEmAndamento = null
  }
}

/** Chamadas simultâneas (ex.: efeito remontado pelo StrictMode) dividem a mesma requisição. */
export function me(): Promise<Usuario> {
  if (meEmAndamento) return meEmAndamento
  const pedido = api<RespostaSessao>('/auth/me')
    .then((r) => r.usuario)
    .finally(() => {
      // Um pedido descartado não pode liberar o que veio depois dele.
      if (meEmAndamento === pedido) meEmAndamento = null
    })
  meEmAndamento = pedido
  return pedido
}
