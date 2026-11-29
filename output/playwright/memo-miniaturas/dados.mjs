// API e R2 simulados para os roteiros desta pasta. Nada chega ao backend nem ao banco.
export const R2 = 'https://r2.simulado/'
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="90"><rect width="200" height="90" fill="#d6336c"/></svg>'

// Pedidos sem arte: cobrem produto do catálogo, silhueta reconhecida pelo nome (fora do catálogo) e
// nome que não dá para reconhecer (sem miniatura).
const SEM_ARTE = [
  { productName: 'Caneca com glitter', variantName: 'Branco' },
  { productName: 'Caneca de porcelana 325 ml', variantName: 'Rosa' },
  { productName: 'Copo térmico', variantName: 'Alumínio' },
  { productName: 'Chaveiro de acrílico', variantName: null },
  { productName: 'Taça de gin 600 ml', variantName: 'Transparente' },
  { productName: 'Azulejo personalizado 10 × 30 cm', variantName: 'Branco' },
]

const fila = () =>
  Array.from({ length: 14 }, (_, n) => {
    const i = n + 1
    // 8 com arte do editor e 6 sem (intercalados).
    const semArte = [1, 3, 5, 7, 9, 11].indexOf(n)
    const item = semArte >= 0 ? SEM_ARTE[semArte] : { productName: 'Caneca branca de porcelana', variantName: 'Branco' }
    return {
      id: `p${i}`, numero: `#LAY-${i}`, cliente: `Cliente ${i}`, produto: item.productName, quantidade: 1,
      entrega: i % 2 ? 'RETIRADA' : 'ENTREGA', status: 'EM_PRODUCAO', prazo: '2026-12-02', primeiroItem: { ...item },
      previewId: semArte >= 0 ? null : `prev-${i}`, previewUrl: null, previewExpiraEm: null,
    }
  })

const maisVendidos = () =>
  [
    'Caneca branca de porcelana',
    'Caneca mágica',
    'Copo térmico',
    'Garrafa térmica com glitter',
    'Squeeze de alumínio 500 ml',
    'Azulejo personalizado 15 × 20 cm',
  ].map((nome, i) => ({ nome, quantidade: 40 - i * 5, valorCentavos: (40 - i * 5) * 3500 }))

/** Objetos novos a cada chamada, como numa resposta de verdade. */
export function visaoGeral() {
  return {
    indicadores: ['a', 'b', 'c', 'd'].map((id) => ({ id, rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' })),
    vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
    status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 14 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
    fila: fila(), alertas: [], maisVendidos: maisVendidos(),
  }
}

const itemPedido = (n, personalizacao) => ({
  id: `item-000${n}`, productName: 'Caneca de porcelana 325 ml', variantName: 'Rosa', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', customization: personalizacao,
})
export const pedido = (id) => ({
  id, number: Number(id.slice(1)), status: 'EM_PRODUCAO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: '2026-11-20T12:00:00.000Z', notes: null,
  customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
  items: [itemPedido(1, null)],
  payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }],
  statusHistory: [{ id: 'h', toStatus: 'RECEBIDO', createdAt: '2026-11-20T12:00:00.000Z', changedBy: null }],
})

export async function simularApi(page) {
  await page.route(`${R2}**`, (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: SVG }))
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => {
    const url = new URL(r.request().url())
    const u = url.pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const arte = u.match(/art-files\/([^/]+)\/download/)
    if (arte) return json({ url: `${R2}${arte[1]}.svg` })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('area-entrega')) return json([{ cidade: 'Cabedelo', bairro: 'Centro', valor: '5.00' }])
    if (u.includes('dashboard/lote')) {
      const partes = (url.searchParams.get('incluir') || '').split(',')
      const corpo = {}
      if (partes.includes('visao-geral')) corpo.visaoGeral = visaoGeral()
      if (partes.includes('vendas-recentes')) corpo.vendasRecentes = []
      if (partes.includes('fila-producao')) corpo.filaProducao = fila()
      if (partes.includes('contadores-menu')) corpo.contadoresMenu = { producao: 14, estoque: 0 }
      return json(corpo)
    }
    const um = u.match(/orders\/(p\d+)$/)
    if (um) return json(pedido(um[1]))
    if (u.endsWith('/orders')) return json({ data: [pedido('p1')], meta: { total: 1 } })
    return json({ message: 'simulado' }, 404)
  })
}
