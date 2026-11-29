// Ficha de produção com item sem personalização, API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/ficha-sem-personalizacao/'
  const base = 'http://localhost:5173'
  const res = { telas: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const item = (n, productName, variantName, customization = null) => ({ id: `item-000${n}`, productName, variantName, unitPrice: '40.00', quantity: 1, totalPrice: '40.00', customization })
  const pedido = {
    id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [
      item(1, 'Caneca com alça e interior de cor', 'Azul'),
      item(2, 'Carregador turbo USB-C 20 W', 'Preto / Sem cabo'),
      item(3, 'Copo térmico', 'Branco', { mode: 'UPLOAD_SIMPLES', text: null, notes: 'liso mesmo', positioningNotes: null, designJson: null, files: [] }),
      item(4, 'Produto que saiu do catálogo', null),
    ],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [],
  }
  const fila = [{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca', quantidade: 4, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: null }]
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json([])
    if (u.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
    if (u.includes('fila-producao')) return json(fila)
    if (/orders\/p1/.test(u)) return json(pedido)
    return json({ message: 'simulado' }, 404)
  })
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto(base + '/admin/producao?pedido=p1')
    const arte = page.getByRole('region', { name: 'Arte final' })
    await arte.waitFor()
    for (let i = 1; i <= 4; i++) {
      await page.getByRole('button', { name: new RegExp(`^${i} · `) }).click()
      await page.waitForTimeout(500)
      await arte.screenshot({ path: `${out}item${i}-${largura}.png` })
      res.telas.push({ largura, item: i, foto: await arte.getByRole('img', { name: /sem personalização/ }).count(), sobra: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) })
    }
  }
  return res
}
