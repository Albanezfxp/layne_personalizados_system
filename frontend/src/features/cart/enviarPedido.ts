import { api } from '../../lib/api'
import { nomeCompleto } from '../products/catalogo'
import type { LinhaCarrinho } from './useCarrinho'
import { VALIDADE_ARTE_MS, type DadosCheckout } from './tipos'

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
  /** Total calculado pelo backend (produtos + frete). */
  total: string
}

const reais = (centavos: number) => (centavos / 100).toFixed(2)

/** A arte do editor sumiu do bucket (ou está prestes a sumir): o cliente precisa refazê-la. */
export class ArteExpiradaError extends Error {
  constructor(produto: string) {
    super(`A personalização de "${produto}" expirou. Remova o item da sacola e personalize de novo.`)
    this.name = 'ArteExpiradaError'
  }
}

export async function enviarPedido(dados: DadosCheckout, linhas: LinhaCarrinho[], subtotalCentavos: number): Promise<PedidoCriado> {
  // Antes de criar qualquer coisa: não deixa um pedido pela metade por causa de arte vencida.
  for (const linha of linhas) {
    const arte = linha.personalizacao?.arte
    if (arte && Date.now() - arte.enviadaEm > VALIDADE_ARTE_MS) throw new ArteExpiradaError(nomeCompleto(linha.produto))
  }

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
      const { arte, designJson } = linha.personalizacao
      const personalizacao = await post<{ id: string }>('/item-customizations', {
        orderItemId: item.id,
        mode: arte ? 'EDITOR_2D' : 'UPLOAD_SIMPLES',
        text: linha.personalizacao.resumo || null,
        notes: linha.personalizacao.observacoes.trim() || null,
        ...(arte && designJson != null && { designJson }),
      })
      if (arte) {
        // O backend move os rascunhos do R2 para artes/{pedidoId}/ e registra os arquivos.
        await post('/art-files/from-rascunho', {
          customizationId: personalizacao.id,
          type: 'FINAL_HD',
          chaveRascunho: arte.chaveHd,
          width: arte.largura,
          height: arte.altura,
        })
        await post('/art-files/from-rascunho', {
          customizationId: personalizacao.id,
          type: 'PREVIEW',
          chaveRascunho: arte.chavePreview,
        })
        for (const original of arte.originais ?? []) {
          await post('/art-files/from-rascunho', {
            customizationId: personalizacao.id,
            type: 'ORIGINAL',
            chaveRascunho: original.chave,
            width: original.largura,
            height: original.altura,
          })
        }
      }
    }
  }

  // Pedido completo: dispara o e-mail de "pedido recebido". Se falhar, o pedido já existe;
  // o envio é reenviado pelo backend e não deve derrubar a confirmação para o cliente.
  await post(`/orders/${pedido.id}/notify-received`, {}).catch(() => undefined)

  await registrarPixPago(pedido.id, Math.round(Number(pedido.total) * 100)).catch(() => undefined)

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
