/** WhatsApp de suporte da loja (só dúvidas; o pedido é sempre pelo site). Número provisório. */
export const WHATSAPP_SUPORTE = '5583921601981'
export const WHATSAPP_SUPORTE_FORMATADO = '(83) 92160-1981'

/** Link do WhatsApp de suporte. `numero` (só dígitos, com 55) vem das configurações da loja. */
export function linkWhatsapp(mensagem?: string, numero: string = WHATSAPP_SUPORTE): string {
  const texto = mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''
  return `https://wa.me/${numero}${texto}`
}

/** 5583921601981 -> (83) 92160-1981. Fora do padrão brasileiro, devolve o texto como veio. */
export function formatarTelefoneBr(bruto: string): string {
  const digitos = bruto.replace(/\D/g, '')
  const local = digitos.length > 11 && digitos.startsWith('55') ? digitos.slice(2) : digitos
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`
  return bruto
}

/** Link para o WhatsApp de um cliente: acrescenta o 55 só se o número ainda não vier com ele. */
export function linkWhatsappCliente(numero: string): string {
  const digitos = numero.replace(/\D/g, '')
  return `https://wa.me/${digitos.length > 11 && digitos.startsWith('55') ? digitos : `55${digitos}`}`
}
