/** WhatsApp de suporte da loja (só dúvidas; o pedido é sempre pelo site). Número provisório. */
export const WHATSAPP_SUPORTE = '5583921601981'
export const WHATSAPP_SUPORTE_FORMATADO = '(83) 92160-1981'

export function linkWhatsapp(mensagem?: string): string {
  const texto = mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''
  return `https://wa.me/${WHATSAPP_SUPORTE}${texto}`
}

/** Link para o WhatsApp de um cliente: acrescenta o 55 só se o número ainda não vier com ele. */
export function linkWhatsappCliente(numero: string): string {
  const digitos = numero.replace(/\D/g, '')
  return `https://wa.me/${digitos.length > 11 && digitos.startsWith('55') ? digitos : `55${digitos}`}`
}
