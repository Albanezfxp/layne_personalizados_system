/*
 * Marca neste aparelho de que o último acesso tinha sessão. Serve só para o painel montar
 * (e pedir os dados) sem esperar o `/auth/me`. Não é prova de login: quem decide é o
 * backend, que responde 401 a qualquer dado pedido sem sessão. Nunca guarda token nem dados.
 * Com o armazenamento bloqueado, não há marca e o painel espera o `/auth/me`.
 */

const CHAVE = 'layne:sessao'

export function temDicaDeSessao(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

export function gravarDicaDeSessao(): void {
  try {
    localStorage.setItem(CHAVE, '1')
  } catch {
    // armazenamento bloqueado: o próximo acesso espera o /auth/me
  }
}

export function apagarDicaDeSessao(): void {
  try {
    localStorage.removeItem(CHAVE)
  } catch {
    // marca velha só adianta a montagem: sem sessão, o backend responde 401
  }
}
