// Card da Visão geral com limite de 9 itens e a nova barra de rolagem (API simulada).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/dropdown-sem-borda/'
  const res = { erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  let total = 14
  const fila = () => Array.from({ length: total }, (_, i) => ({ id: 'p' + i, numero: '#LAY-' + (i + 1), cliente: 'Cliente ' + (i + 1), produto: 'Caneca', quantidade: 1, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: null, primeiroItem: null }))
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url())
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (url.pathname.includes('/dashboard/visao-geral')) return json({ indicadores: [], vendas: { titulo: 'Vendas', descricao: '', pontos: [{ rotuloDica: 'Hoje', valorCentavos: 100, pedidos: 1 }, { rotuloDica: 'Ontem', valorCentavos: 200, pedidos: 1 }], ultimoParcial: false, rotuloParcial: '' }, status: [], fila: fila(), alertas: [], maisVendidos: [] })
    return json({ message: 'simulado' }, 404)
  })
  for (const largura of [1440, 390]) {
    for (total of [5, 14]) {
      await page.setViewportSize({ width: largura, height: 900 })
      await page.goto('http://localhost:5173/admin')
      const area = page.getByRole('group', { name: 'Fila de produção' })
      await area.locator('tbody tr').first().waitFor({ timeout: 8000 })
      await page.waitForTimeout(800)
      res[`${largura} total${total}`] = await area.evaluate((u) => {
        const c = u.getBoundingClientRect()
        const n = [...u.querySelectorAll('tbody tr')].filter((li) => li.getBoundingClientRect().bottom <= c.bottom + 1).length
        return `visiveis=${n} rola=${u.scrollHeight > u.clientHeight + 1} estouroX=${u.scrollWidth > u.clientWidth}`
      })
    }
    const area = page.getByRole('group', { name: 'Fila de produção' })
    await area.evaluate((u) => (u.scrollTop = 150))
    await area.hover()
    await page.waitForTimeout(300)
    await page.locator('article', { has: page.locator('#titulo-fila') }).screenshot({ path: `${out}visao-${largura}.png` })
  }
  return res
}
