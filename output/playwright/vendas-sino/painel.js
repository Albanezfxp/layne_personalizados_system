// Foto do painel aberto, sem relógio simulado.
async (page) => {
  const base = 'http://localhost:5173'
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/vendas-sino/'
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json([12, 13].map((n) => ({ id: 'p' + n, numero: '#LAY-' + n, cliente: 'Ana Souza', valorCentavos: 4590, pagoEm: new Date(Date.now() - n * 60000).toISOString() })))
    if (u.includes('contadores-menu')) return json({ producao: 0, estoque: 0 })
    if (/\/orders\?/.test(u)) return json({ data: [], meta: { total: 0 } })
    return json({}, 404)
  })
  const res = []
  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: 844 })
    await page.goto(base + '/admin/pedidos')
    await page.getByRole('button', { name: /^Notificações/ }).click()
    await page.waitForTimeout(1500)
    res.push(await page.getByRole('dialog', { name: 'Notificações' }).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const topo = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return { opacidade: getComputedStyle(el).opacity, x: r.x, y: r.y, altura: r.height, porCima: el.contains(topo) }
    }))
    await page.screenshot({ path: `${out}sino-${largura}.png` })
  }
  return res
}
