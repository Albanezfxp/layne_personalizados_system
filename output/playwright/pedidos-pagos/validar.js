// Tela de Pedidos só com pedidos pagos, com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/pedidos-pagos/'
  const res = { urls: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const base = { status: 'RECEBIDO', paymentStatus: 'PAGO', createdAt: new Date().toISOString(), customer: { id: 'c', name: 'Ana Souza' } }
  const todos = [
    { ...base, id: 'p1', number: 14 },
    { ...base, id: 'p2', number: 5, paymentStatus: 'PENDENTE' },
    { ...base, id: 'p3', number: 8, status: 'ENTREGUE' },
  ]
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url())
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (url.pathname.endsWith('/orders')) {
      res.urls.push(url.search)
      const filtro = url.searchParams.get('paymentStatus')
      return json({ data: todos.filter((p) => !filtro || p.paymentStatus === filtro), meta: {} })
    }
    return json({ message: 'simulado' }, 404)
  })
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 800 })
    await page.goto('http://localhost:5173/admin/pedidos')
    await page.getByText('LAY-14').first().waitFor()
    await page.waitForTimeout(800)
    res['lista' + largura] = await page.getByRole('region', { name: 'Lista de pedidos' }).getByRole('listitem').allInnerTexts()
    res['filtros' + largura] = await page.locator('select option').allInnerTexts()
    await page.screenshot({ path: `${out}pedidos-${largura}.png` })
  }
  return res
}
