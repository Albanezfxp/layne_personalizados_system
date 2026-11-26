// Em dev, `/api` passa pelo proxy do Vite (mesma origem: o cookie httpOnly da
// sessão funciona sem CORS). Para falar direto com o backend, defina
// VITE_API_URL e habilite CORS com credentials no backend.
const API_URL = import.meta.env.VITE_API_URL || '/api'

/** Evento disparado quando uma rota protegida responde 401 (sessão expirada). */
export const EVENTO_SESSAO_EXPIRADA = 'layne:sessao-expirada'

/** Rotas de auth cujo 401 é tratado pelo próprio chamador (não é "sessão expirada"). */
const ROTAS_AUTH_PUBLICAS = ['/auth/login', '/auth/me']

export class ErroApi extends Error {
  readonly status: number

  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.status = status
    this.name = 'ErroApi'
  }
}

async function lerMensagem(resposta: Response): Promise<string | undefined> {
  try {
    const corpo: unknown = await resposta.json()
    if (corpo && typeof corpo === 'object' && 'message' in corpo) {
      const { message } = corpo as { message: unknown }
      if (typeof message === 'string') return message
      if (Array.isArray(message)) return message.join(' ')
    }
  } catch {
    // corpo vazio ou não-JSON
  }
  return undefined
}

export async function api<T>(caminho: string, init?: RequestInit): Promise<T> {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!resposta.ok) {
    if (resposta.status === 401 && !ROTAS_AUTH_PUBLICAS.some((r) => caminho.startsWith(r))) {
      window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA))
    }
    const mensagem = await lerMensagem(resposta)
    throw new ErroApi(mensagem ?? `Erro ${resposta.status} em ${caminho}`, resposta.status)
  }
  if (resposta.status === 204) return undefined as T
  return resposta.json() as Promise<T>
}
