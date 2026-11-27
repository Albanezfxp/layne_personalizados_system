// Validação da página pública do pedido (API simulada).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/validacao-correcoes/'
  const base = 'http://localhost:5173'
  const res = { casos: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const dia = (d, h) => `2026-11-${d}T${h}:00:00-03:00`
  const historico = [
    { toStatus: 'RECEBIDO', createdAt: dia(20, 10) },
    { toStatus: 'EM_PRODUCAO', createdAt: dia(21, 14) },
    { toStatus: 'PRONTO', createdAt: dia(23, 16) },
    { toStatus: 'ENTREGUE', createdAt: dia(24, 11) },
  ]
  let cenario = {}
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    if (!r.request().url().includes('tracking')) return r.fulfill({ status: 401, body: '{}' })
    if (cenario.rede) return r.abort('internetdisconnected')
    if (cenario.codigo) return r.fulfill({ status: cenario.codigo, contentType: 'application/json', body: '{}' })
    const n = ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'].indexOf(cenario.status) + 1
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        number: 12, status: cenario.status, paymentStatus: cenario.pagamento ?? 'PAGO', deliveryType: cenario.entrega ?? 'RETIRADA', total: '45.90',
        statusHistory: historico.slice(0, n),
        items: [{ productName: 'Caneca de porcelana', variantName: 'Branca', quantity: 1, totalPrice: '45.90', previewUrl: null }],
      }),
    })
  })

  async function ler(nome, largura) {
    await page.waitForTimeout(900)
    const dados = await page.evaluate(() => ({
      titulo: document.querySelector('main h1')?.textContent,
      focoNoTitulo: document.activeElement?.tagName === 'H1',
      etapas: [...document.querySelectorAll('ol[aria-label="Andamento do pedido"] li')].map((li) => li.innerText.replace(/\n/g, ' · ')),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }))
    res.casos.push({ nome, largura, ...dados })
    await page.screenshot({ path: `${out}pedido-${nome}-${largura}.png`, fullPage: true })
  }

  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: largura < 800 ? 844 : 900 })
    const casos = {
      recebido: { status: 'RECEBIDO' },
      'pagamento-pendente': { status: 'RECEBIDO', pagamento: 'PENDENTE' },
      producao: { status: 'EM_PRODUCAO', entrega: 'ENTREGA' },
      pronto: { status: 'PRONTO' },
      entregue: { status: 'ENTREGUE', entrega: 'ENTREGA' },
      'nao-existe': { codigo: 404 },
      'erro-servidor': { codigo: 502 },
      'sem-rede': { rede: true },
    }
    for (const [nome, c] of Object.entries(casos)) {
      cenario = c
      await page.goto(`${base}/pedido/${nome}`)
      await ler(nome, largura)
    }
    // A conexão volta: "Tentar de novo" carrega o pedido sem recarregar a página.
    cenario = { status: 'EM_PRODUCAO' }
    await page.getByRole('button', { name: 'Tentar de novo' }).press('Enter')
    await ler('depois-de-tentar', largura)
  }
  return res
}
