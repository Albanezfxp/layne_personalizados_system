import { formatarTelefoneBr } from '../../lib/whatsapp'
import { FORMATOS_ARTE, TAMANHO_ARTE_TETO_MB, type Configuracoes, type FormatoArte } from '../configuracoes/tipos'
import type { AlteracoesConfiguracoes } from './useConfiguracoesPainel'

/** O que a tela edita: textos e números ficam como o usuário digitou até a hora de salvar. */
export interface FormularioConfiguracoes {
  storeName: string
  whatsapp: string
  replyToEmail: string
  pickupAddress: string
  pickupHours: string
  footerPhrase: string
  lowStockThreshold: string
  allowPickup: boolean
  allowDelivery: boolean
  ordersPaused: boolean
  pausedMessage: string
  maxArtSizeMb: string
  acceptedArtTypes: FormatoArte[]
}

export type ErrosFormulario = Partial<Record<keyof FormularioConfiguracoes, string>>

export type SecaoConfiguracoes = 'loja' | 'pedidos' | 'upload' | 'conta'

/** Em que seção está cada campo, para abrir a que tem erro. */
export const SECAO_DO_CAMPO: Record<keyof FormularioConfiguracoes, SecaoConfiguracoes> = {
  storeName: 'loja',
  whatsapp: 'loja',
  replyToEmail: 'loja',
  pickupAddress: 'loja',
  pickupHours: 'loja',
  footerPhrase: 'loja',
  lowStockThreshold: 'pedidos',
  allowPickup: 'pedidos',
  allowDelivery: 'pedidos',
  ordersPaused: 'pedidos',
  pausedMessage: 'pedidos',
  maxArtSizeMb: 'upload',
  acceptedArtTypes: 'upload',
}

export function formularioDe(c: Configuracoes): FormularioConfiguracoes {
  return {
    storeName: c.storeName,
    whatsapp: c.whatsapp ? formatarTelefoneBr(c.whatsapp) : '',
    replyToEmail: c.replyToEmail ?? '',
    pickupAddress: c.pickupAddress ?? '',
    pickupHours: c.pickupHours ?? '',
    footerPhrase: c.footerPhrase,
    lowStockThreshold: String(c.lowStockThreshold),
    allowPickup: c.allowPickup,
    allowDelivery: c.allowDelivery,
    ordersPaused: c.ordersPaused,
    pausedMessage: c.pausedMessage ?? '',
    maxArtSizeMb: String(c.maxArtSizeMb),
    acceptedArtTypes: FORMATOS_ARTE.filter((f) => c.acceptedArtTypes.includes(f)),
  }
}

/** Máscara de telefone enquanto se digita: (83) 99999-9999, como no checkout. Aceita colar com +55. */
export function mascararTelefone(texto: string): string {
  let digitos = texto.replace(/\D/g, '')
  if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2)
  digitos = digitos.slice(0, 11)
  if (digitos.length === 0) return ''
  const ddd = digitos.slice(0, 2)
  const resto = digitos.slice(2)
  if (digitos.length <= 2) return `(${ddd}`
  if (resto.length <= 4) return `(${ddd}) ${resto}`
  if (digitos.length === 11) return `(${ddd}) ${resto.slice(0, 5)}-${resto.slice(5)}`
  return `(${ddd}) ${resto.slice(0, 4)}-${resto.slice(4)}`
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const INTEIRO = /^\d+$/

/** As mesmas regras da API, para o erro aparecer ao lado do campo antes de enviar. */
export function validar(f: FormularioConfiguracoes): ErrosFormulario {
  const erros: ErrosFormulario = {}
  if (!f.storeName.trim()) erros.storeName = 'Informe o nome da loja.'
  else if (f.storeName.trim().length > 80) erros.storeName = 'Use até 80 caracteres.'

  const digitosZap = f.whatsapp.replace(/\D/g, '')
  if (digitosZap && digitosZap.length !== 10 && digitosZap.length !== 11) {
    erros.whatsapp = 'Informe o DDD e o número, por exemplo (83) 99999-9999.'
  }

  if (f.replyToEmail.trim() && !EMAIL.test(f.replyToEmail.trim())) erros.replyToEmail = 'Esse e-mail parece incompleto.'
  if (f.pickupAddress.trim().length > 240) erros.pickupAddress = 'Use até 240 caracteres.'
  if (f.pickupHours.trim().length > 120) erros.pickupHours = 'Use até 120 caracteres.'

  if (!f.footerPhrase.trim()) erros.footerPhrase = 'Informe a frase do rodapé.'
  else if (f.footerPhrase.trim().length > 120) erros.footerPhrase = 'Use até 120 caracteres.'

  if (!INTEIRO.test(f.lowStockThreshold.trim())) erros.lowStockThreshold = 'Informe um número inteiro, de 0 para cima.'
  else if (Number(f.lowStockThreshold) > 10_000) erros.lowStockThreshold = 'Esse número é grande demais.'

  if (!f.allowPickup && !f.allowDelivery) {
    erros.allowPickup = 'Deixe pelo menos uma forma de entrega ligada.'
  }
  if (f.pausedMessage.trim().length > 200) erros.pausedMessage = 'Use até 200 caracteres.'

  const mb = Number(f.maxArtSizeMb.trim())
  if (!INTEIRO.test(f.maxArtSizeMb.trim()) || mb < 1 || mb > TAMANHO_ARTE_TETO_MB) {
    erros.maxArtSizeMb = `Informe de 1 a ${TAMANHO_ARTE_TETO_MB} MB, sem vírgula.`
  }
  if (f.acceptedArtTypes.length === 0) erros.acceptedArtTypes = 'Aceite pelo menos um formato.'
  return erros
}

const igualLista = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i])

export function houveMudanca(atual: FormularioConfiguracoes, base: FormularioConfiguracoes): boolean {
  return (Object.keys(atual) as (keyof FormularioConfiguracoes)[]).some((k) => {
    const a = atual[k]
    const b = base[k]
    return Array.isArray(a) && Array.isArray(b) ? !igualLista(a, b) : a !== b
  })
}

/** Só o que mudou em relação ao salvo, já no formato da API. */
export function alteracoesDe(atual: FormularioConfiguracoes, base: FormularioConfiguracoes): AlteracoesConfiguracoes {
  const saida: AlteracoesConfiguracoes = {}
  const mudou = <K extends keyof FormularioConfiguracoes>(k: K) =>
    Array.isArray(atual[k]) ? !igualLista(atual[k] as string[], base[k] as string[]) : atual[k] !== base[k]

  if (mudou('storeName')) saida.storeName = atual.storeName.trim()
  if (mudou('whatsapp')) saida.whatsapp = atual.whatsapp.replace(/\D/g, '')
  if (mudou('replyToEmail')) saida.replyToEmail = atual.replyToEmail.trim()
  if (mudou('pickupAddress')) saida.pickupAddress = atual.pickupAddress.trim()
  if (mudou('pickupHours')) saida.pickupHours = atual.pickupHours.trim()
  if (mudou('footerPhrase')) saida.footerPhrase = atual.footerPhrase.trim()
  if (mudou('lowStockThreshold')) saida.lowStockThreshold = Number(atual.lowStockThreshold)
  if (mudou('allowPickup')) saida.allowPickup = atual.allowPickup
  if (mudou('allowDelivery')) saida.allowDelivery = atual.allowDelivery
  if (mudou('ordersPaused')) saida.ordersPaused = atual.ordersPaused
  if (mudou('pausedMessage')) saida.pausedMessage = atual.pausedMessage.trim()
  if (mudou('maxArtSizeMb')) saida.maxArtSizeMb = Number(atual.maxArtSizeMb)
  if (mudou('acceptedArtTypes')) saida.acceptedArtTypes = atual.acceptedArtTypes
  return saida
}
