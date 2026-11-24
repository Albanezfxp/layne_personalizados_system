import { api } from '../../lib/api'
import { nomeCompleto } from '../products/catalogo'
import type { LinhaCarrinho } from './useCarrinho'
import type { DadosCheckout } from './tipos'

/*
 * Envio do pedido ao backend (por enquanto só Pix, sem gateway). Passos: cliente
 * (upsert por e-mail) → pedido → itens → personalização de cada item → pagamento.
 *
 * TEMPORÁRIO: sem gateway integrado, ao concluir a compra por Pix o pagamento já é
 * registrado e marcado como PAGO. Quando o Mercado Pago entrar, remover o passo
 * "registrarPixPago" e confirmar só pelo webhook (CLAUDE.md: pedido só entra na fila quando pago).
 */

export interface PedidoCriado {
  id: string
  number: number
  trackingToken: string
}

const reais = (centavos: number) => (centavos / 100).toFixed(2)

export async function enviarPedido(dados: DadosCheckout, linhas: LinhaCarrinho[], subtotalCentavos: number): Promise<PedidoCriado> {
  const post = <T>(caminho: string, corpo: unknown) =>
    api<T>(caminho, { method: 'POST', body: JSON.stringify(corpo) })

  const cliente = await post<{ id: string }>('/customers/upsert', {
    name: dados.nome.trim(),
    email: dados.email.trim(),
    whatsapp: dados.whatsapp,
  })

  const entrega = dados.entrega === 'ENTREGA'
  const pedido = await post<PedidoCriado>('/orders', {
    customerId: cliente.id,
    subtotal: reais(subtotalCentavos),
    deliveryType: dados.entrega,
    ...(entrega && {
      addressZip: dados.cep,
      addressStreet: dados.rua,
      addressNumber: dados.numero,
      addressComplement: dados.complemento.trim() || null,
      addressNeighborhood: dados.bairro,
      addressCity: dados.cidade,
      addressState: dados.uf,
    }),
  })

  for (const linha of linhas) {
    const item = await post<{ id: string }>('/order-items', {
      orderId: pedido.id,
      productName: nomeCompleto(linha.produto),
      variantName: [linha.cor.nome, linha.variacao].filter(Boolean).join(' / ') || null,
      unitPrice: reais(linha.produto.precoCentavos),
      quantity: linha.unidades,
      totalPrice: reais(linha.totalCentavos),
    })
    if (linha.personalizacao) {
      await post('/item-customizations', {
        orderItemId: item.id,
        mode: 'UPLOAD_SIMPLES',
        text: linha.personalizacao.resumo || null,
        notes: linha.personalizacao.observacoes.trim() || null,
      })
    }
  }

  // Pedido completo: dispara o e-mail de "pedido recebido". Se falhar, o pedido já existe;
  // o envio é reenviado pelo backend e não deve derrubar a confirmação para o cliente.
  await post(`/orders/${pedido.id}/notify-received`, {}).catch(() => undefined)

  await registrarPixPago(pedido.id, subtotalCentavos).catch(() => undefined)

  return pedido
}

/** Registra o pagamento Pix do pedido e já o marca como pago (simulação até o gateway existir). */
async function registrarPixPago(pedidoId: string, totalCentavos: number) {
  const pagamento = await api<{ id: string }>('/payments', {
    method: 'POST',
    body: JSON.stringify({ orderId: pedidoId, method: 'PIX', amount: reais(totalCentavos) }),
  })
  await api(`/payments/${pagamento.id}/mark-paid`, { method: 'PATCH' })
}
