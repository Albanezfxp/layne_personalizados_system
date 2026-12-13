import { api } from '../../lib/api'
import { nomeCompleto } from '../products/catalogo'
import type { LinhaCarrinho } from './useCarrinho'
import { VALIDADE_ARTE_MS, type DadosCheckout } from './tipos'

/*
 * Envio do pedido ao backend (por enquanto só Pix, sem gateway). Uma única chamada
 * (POST /checkout) grava cliente, pedido, itens, personalizações e artes; depois o pagamento.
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

export async function enviarPedido(dados: DadosCheckout, linhas: LinhaCarrinho[]): Promise<PedidoCriado> {
  // Antes de criar qualquer coisa: não deixa um pedido pela metade por causa de arte vencida.
  for (const linha of linhas) {
    const arte = linha.personalizacao?.arte
    if (arte && Date.now() - arte.enviadaEm > VALIDADE_ARTE_MS) throw new ArteExpiradaError(nomeCompleto(linha.produto))
  }

  const entrega = dados.entrega === 'ENTREGA'
  // Só slugs e quantidades: o backend calcula preço, frete e total.
  const pedido = await api<PedidoCriado>('/checkout', {
    method: 'POST',
    body: JSON.stringify({
      cliente: { name: dados.nome.trim(), email: dados.email.trim(), whatsapp: dados.whatsapp },
      entrega: {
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
      },
      itens: linhas.map((linha) => ({
        produto: linha.produto.id,
        cor: linha.cor.id,
        opcao: linha.variacao ?? null,
        quantidade: linha.unidades,
        ...(linha.personalizacao && { personalizacao: personalizacaoDe(linha.personalizacao) }),
      })),
    }),
  })

  await registrarPixPago(pedido.id, Math.round(Number(pedido.total) * 100)).catch(() => undefined)

  return pedido
}

function personalizacaoDe(p: NonNullable<LinhaCarrinho['personalizacao']>) {
  const { arte, designJson } = p
  return {
    mode: arte ? 'EDITOR_2D' : 'UPLOAD_SIMPLES',
    text: p.resumo || null,
    notes: p.observacoes.trim() || null,
    ...(arte && designJson != null && { designJson }),
    artes: arte
      ? [
          { type: 'FINAL_HD', chaveRascunho: arte.chaveHd, width: arte.largura, height: arte.altura },
          { type: 'PREVIEW', chaveRascunho: arte.chavePreview },
          ...(arte.originais ?? []).map((o) => ({
            type: 'ORIGINAL',
            chaveRascunho: o.chave,
            width: o.largura,
            height: o.altura,
          })),
        ]
      : [],
  }
}

/** Registra o pagamento Pix do pedido e já o marca como pago (simulação até o gateway existir). */
async function registrarPixPago(pedidoId: string, totalCentavos: number) {
  const pagamento = await api<{ id: string }>('/payments', {
    method: 'POST',
    body: JSON.stringify({ orderId: pedidoId, method: 'PIX', amount: reais(totalCentavos) }),
  })
  await api(`/payments/${pagamento.id}/mark-paid`, { method: 'PATCH' })
}
