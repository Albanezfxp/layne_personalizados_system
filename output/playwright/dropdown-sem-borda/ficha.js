// Botão "Abrir na fila de produção" no cabeçalho da ficha (API simulada, nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/dropdown-sem-borda/'
  const res = { erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const pedido = { id: 'p1', number: 14, status: 'RECEBIDO', paymentStatus: 'PAGO', createdAt: new Date().toISOString(), customer: { id: 'a', name: 'Ana Souza', whatsapp: '(83) 99999-0000' }, deliveryType: 'RETIRADA', total: '45.00', payments: [], items: [], statusHistory: [], notes: null }
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url())
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (url.pathname.endsWith('/orders')) return json({ data: [pedido], meta: {} })
    if (url.pathname.endsWith('/orders/p1')) return json(pedido)
    return json({ message: 'simulado' }, 404)
  })
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 800 })
    await page.goto('http://localhost:5173/admin/pedidos?pedido=p1')
    const botao = page.getByRole('link', { name: 'Abrir na fila de produção' })
    await botao.waitFor()
    await page.waitForTimeout(600)
    res[largura] = await botao.evaluate((e) => ({ noCabecalho: !!e.closest('header[class*="cabeca"]'), href: e.getAttribute('href'), estouro: document.documentElement.scrollWidth > window.innerWidth }))
    await page.screenshot({ path: `${out}ficha-${largura}.png` })
  }
  return res
}
