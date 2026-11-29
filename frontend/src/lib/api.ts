// Em dev, `/api` passa pelo proxy do Vite (mesma origem: o cookie httpOnly da
// sessão funciona sem CORS). Para falar direto com o backend, defina
// VITE_API_URL e habilite CORS com credentials no backend.
const API_URL = import.meta.env.VITE_API_URL || '/api'

/** Endereço completo, para o que não passa por `api` (ex.: a conexão de avisos). */
export const urlDaApi = (caminho: string) => `${API_URL}${caminho}`

/** Evento disparado quando uma rota protegida responde 401 (sessão expirada). */
export const EVENTO_SESSAO_EXPIRADA = 'layne:sessao-expirada'

/** Rotas de auth cujo 401 é tratado pelo próprio chamador (não é "sessão expirada"). */
const ROTAS_AUTH_PUBLICAS = ['/auth/login', '/auth/me']

/** Avança a cada login: um 401 de pedido feito antes dele não derruba a sessão nova. */
let geracaoSessao = 0

export function marcarNovaSessao(): void {
  geracaoSessao++
}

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

/**
 * Só corpo em texto (o nosso é sempre JSON) ganha `Content-Type: application/json`.
 * Sem o header, o GET continua "simples" para o CORS (sem pré-consulta OPTIONS), e o
 * navegador define o tipo certo de FormData, Blob etc. O header do chamador prevalece.
 */
function montarCabecalhos(init?: RequestInit): Headers {
  const cabecalhos = new Headers(init?.headers)
  if (typeof init?.body === 'string' && !cabecalhos.has('Content-Type')) {
    cabecalhos.set('Content-Type', 'application/json')
  }
  return cabecalhos
}

export async function api<T>(caminho: string, init?: RequestInit): Promise<T> {
  const geracao = geracaoSessao
  const resposta = await fetch(urlDaApi(caminho), {
    ...init,
    credentials: 'include',
    headers: montarCabecalhos(init),
  })
  if (!resposta.ok) {
    const sessaoAtual = geracao === geracaoSessao
    if (resposta.status === 401 && sessaoAtual && !ROTAS_AUTH_PUBLICAS.some((r) => caminho.startsWith(r))) {
      window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA))
    }
    const mensagem = await lerMensagem(resposta)
    throw new ErroApi(mensagem ?? `Erro ${resposta.status} em ${caminho}`, resposta.status)
  }
  if (resposta.status === 204) return undefined as T
  return resposta.json() as Promise<T>
}
