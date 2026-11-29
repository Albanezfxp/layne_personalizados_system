// Busca e filtro no topo da tela de Pedidos (API simulada, nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/dropdown-sem-borda/'
  const res = { erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const base = { status: 'RECEBIDO', paymentStatus: 'PAGO', createdAt: new Date().toISOString() }
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url())
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (url.pathname.endsWith('/orders')) return json({ data: [
      { ...base, id: 'p1', number: 14, customer: { id: 'a', name: 'Ana Souza' } },
      { ...base, id: 'p2', number: 8, status: 'ENTREGUE', customer: { id: 'b', name: 'Bruno Lima' } },
    ], meta: {} })
    return json({ message: 'simulado' }, 404)
  })
  const itens = () => page.getByRole('region', { name: 'Lista de pedidos' }).getByRole('listitem').count()
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 800 })
    await page.goto('http://localhost:5173/admin/pedidos')
    await page.getByText('LAY-14').first().waitFor()
    const r = (res[largura] = { campos: await page.locator('input[type=search]').count() })
    const busca = page.getByPlaceholder('Número ou cliente')
    await busca.click()
    await busca.pressSequentially('bruno', { delay: 40 })
    await page.waitForTimeout(500)
    r.buscando = [await itens(), await busca.inputValue(), page.url().split('/admin/')[1]]
    r.foco = await busca.evaluate((e) => { const s = getComputedStyle(e); return [s.borderTopColor, s.boxShadow, s.outlineStyle] })
    await busca.fill('')
    await page.waitForTimeout(400)
    r.limpo = await itens()
    await page.locator('button[aria-haspopup=listbox]').click()
    await page.getByRole('listbox').waitFor()
    await page.waitForTimeout(600)
    r.borda = await page.getByRole('listbox').evaluate((e) => getComputedStyle(e).borderTopWidth)
    await page.screenshot({ path: `${out}filtro-${largura}.png` })
    await page.getByRole('option', { name: 'Entregue' }).click()
    await page.waitForTimeout(400)
    r.filtrado = await itens()
    r.estouro = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  }
  return res
}
