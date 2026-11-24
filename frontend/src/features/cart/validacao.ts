import type { DadosCheckout } from './tipos'

export type CampoCheckout = keyof DadosCheckout
export type ErrosCheckout = Partial<Record<CampoCheckout, string>>

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '')
}

/** "11912345678" vira "(11) 91234-5678" enquanto a pessoa digita. */
export function mascararWhatsapp(valor: string): string {
  const d = soDigitos(valor).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const corte = d.length === 11 ? 7 : 6
  if (d.length <= corte) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`
}

/** "01310100" vira "01310-100". */
export function mascararCep(valor: string): string {
  const d = soDigitos(valor).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Valida um campo isolado (usado no blur e no envio). Devolve a mensagem ou null. */
export function validarCampo(campo: CampoCheckout, dados: DadosCheckout): string | null {
  const valor = String(dados[campo] ?? '').trim()
  const entrega = dados.entrega === 'ENTREGA'
  switch (campo) {
    case 'nome':
      if (!valor) return 'Conta pra gente o seu nome.'
      if (valor.split(/\s+/).length < 2) return 'Escreva nome e sobrenome.'
      return null
    case 'whatsapp': {
      const d = soDigitos(valor)
      if (!d) return 'Precisamos do seu WhatsApp para avisar sobre o pedido.'
      if (d.length < 10) return 'Confira o número: DDD + telefone.'
      return null
    }
    case 'email':
      if (!valor) return 'Informe um e-mail para receber a confirmação.'
      if (!EMAIL.test(valor)) return 'Confira o e-mail, parece que falta algo.'
      return null
    case 'cep':
      if (!entrega) return null
      return soDigitos(valor).length === 8 ? null : 'Informe o CEP com 8 números.'
    case 'rua':
      return entrega && !valor ? 'Informe a rua.' : null
    case 'numero':
      return entrega && !valor ? 'Informe o número (ou “s/n”).' : null
    case 'bairro':
      return entrega && !valor ? 'Informe o bairro.' : null
    case 'cidade':
      return entrega && !valor ? 'Informe a cidade.' : null
    case 'uf':
      if (!entrega) return null
      return /^[A-Za-z]{2}$/.test(valor) ? null : 'UF com 2 letras.'
    default:
      return null
  }
}

/** Ordem dos campos na tela: o primeiro com erro recebe o foco. */
export const ORDEM_CAMPOS: CampoCheckout[] = ['nome', 'whatsapp', 'email', 'cep', 'rua', 'numero', 'bairro', 'cidade', 'uf']

export function validarTudo(dados: DadosCheckout): ErrosCheckout {
  const erros: ErrosCheckout = {}
  for (const campo of ORDEM_CAMPOS) {
    const erro = validarCampo(campo, dados)
    if (erro) erros[campo] = erro
  }
  return erros
}

export interface EnderecoCep {
  rua: string
  bairro: string
  cidade: string
  uf: string
}

/** Preenche o endereço pelo CEP (ViaCEP, público e gratuito). Falha em silêncio: a pessoa digita à mão. */
export async function buscarCep(cep: string, sinal?: AbortSignal): Promise<EnderecoCep | null> {
  const d = soDigitos(cep)
  if (d.length !== 8) return null
  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal: sinal })
    if (!resposta.ok) return null
    const json = (await resposta.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string }
    if (json.erro) return null
    return { rua: json.logradouro ?? '', bairro: json.bairro ?? '', cidade: json.localidade ?? '', uf: json.uf ?? '' }
  } catch {
    return null
  }
}
