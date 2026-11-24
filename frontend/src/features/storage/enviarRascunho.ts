import { api } from '../../lib/api'

/*
 * Envio da arte para o R2 antes de existir pedido. O backend devolve uma URL assinada para
 * `rascunhos/{uuid}.ext`; o navegador envia o arquivo direto (PUT), sem passar pelo servidor.
 * O bucket apaga rascunhos sozinho em 1 dia; no checkout o backend move para artes/{pedidoId}/.
 */

interface UrlRascunho {
  chave: string
  url: string
}

export async function enviarRascunho(arquivo: Blob): Promise<string> {
  const { chave, url } = await api<UrlRascunho>('/storage/rascunho-url', {
    method: 'POST',
    body: JSON.stringify({ contentType: arquivo.type, tamanho: arquivo.size }),
  })
  // Fetch cru: o api() força JSON e o PUT precisa do mesmo Content-Type com que a URL foi assinada.
  const resposta = await fetch(url, { method: 'PUT', body: arquivo, headers: { 'Content-Type': arquivo.type } })
  if (!resposta.ok) throw new Error(`Falha ao enviar a arte (${resposta.status}).`)
  return chave
}
