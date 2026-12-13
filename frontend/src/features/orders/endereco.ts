import type { PedidoDetalhe } from './tipos'

/** "Rua A, 10, Apto 2 · Manaíra · João Pessoa/PB · CEP 58000-000"; vazio quando não há endereço. */
export function enderecoDeEntrega(p: PedidoDetalhe): string {
  const rua = [p.addressStreet, p.addressNumber, p.addressComplement].filter(Boolean).join(', ')
  const cidade = [p.addressCity, p.addressState].filter(Boolean).join('/')
  const cep = p.addressZip ? `CEP ${p.addressZip}` : ''
  return [rua, p.addressNeighborhood, cidade, cep].filter(Boolean).join(' · ')
}
