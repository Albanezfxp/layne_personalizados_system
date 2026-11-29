// Downloads só na Fila de produção e só depois de "Iniciar produção" (API simulada, nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/downloads-fila/'
  const base = 'http://localhost:5173'
  const res = { passos: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const arquivo = (id, type) => ({ id, type, mimeType: 'image/png', sizeBytes: 120000, width: 2000, height: 900 })
  const customization = {
    mode: 'EDITOR_2D', text: 'Feliz dia', notes: 'Centralizar', positioningNotes: null,
    designJson: { impressao: { larguraMm: 200, alturaMm: 90, pecas: 1, tecnica: 'SUBLIMACAO', espelhar: true } },
    files: [arquivo('a1', 'FINAL_HD'), arquivo('a2', 'PREVIEW'), arquivo('a3', 'ORIGINAL')],
  }
  let pedido
  const novoPedido = () => ({
    id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [{ id: 'item-0001', productName: 'Caneca', variantName: 'Branca', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', customization }],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }],
    statusHistory: [{ id: 'h', toStatus: 'RECEBIDO', createdAt: new Date().toISOString(), changedBy: null }],
  })
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url()).pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json([])
    if (u.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
    if (u.includes('fila-producao')) return json([{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca', quantidade: 1, entrega: 'RETIRADA', status: pedido.status, prazo: null, previewId: null }])
    if (u.includes('art-files')) return json({ url: base + '/favicon.svg' })
    if (r.request().method() !== 'GET' && u.includes('orders/p1')) {
      pedido = { ...pedido, status: JSON.parse(r.request().postData()).status }
      return json(pedido)
    }
    if (u.endsWith('orders/p1')) return json(pedido)
    if (u.endsWith('/orders')) return json({ data: [pedido], meta: {} })
    return json({ message: 'simulado' }, 404)
  })
  const botoes = async () => (await page.getByRole('main').getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean)
  const registrar = async (nome, largura) => {
    await page.waitForTimeout(700)
    res.passos.push({
      nome, largura, botoes: await botoes(),
      aviso: await page.getByText('Os downloads aparecem depois').count(),
      sobra: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    })
    await page.screenshot({ path: `${out}${nome}-${largura}.png`, fullPage: true })
  }
  for (const largura of [1440, 390]) {
    pedido = novoPedido()
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto(base + '/admin/pedidos?pedido=p1')
    await page.getByRole('heading', { name: /LAY-12/ }).waitFor()
    await registrar('pedidos', largura)
    await page.getByRole('link', { name: 'Abrir na fila de produção' }).click()
    await page.getByRole('button', { name: 'Iniciar produção' }).waitFor()
    await registrar('fila-recebido', largura)
    await page.getByRole('button', { name: 'Iniciar produção' }).click()
    await page.getByRole('button', { name: 'Marcar como pronto' }).waitFor()
    await registrar('fila-producao', largura)
  }
  return res
}
