// Listas de Pedidos e Fila de produção com no máximo 9 itens visíveis (API simulada).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/dropdown-sem-borda/'
  const res = { erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  let total = 14
  const nums = () => Array.from({ length: total }, (_, i) => i + 1)
  const pedido = (i) => ({ id: 'p' + i, number: i, status: 'RECEBIDO', paymentStatus: 'PAGO', createdAt: new Date(Date.now() - (50 - i) * 60000).toISOString(), customer: { id: 'a', name: 'Cliente ' + i, whatsapp: '(83) 99999-0000' }, deliveryType: 'RETIRADA', total: '45.00', payments: [], items: [], statusHistory: [], notes: null })
  const fila = (i) => ({ id: 'p' + i, numero: '#LAY-' + i, cliente: 'Cliente ' + i, produto: 'Caneca', quantidade: 1, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: null, primeiroItem: null })
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const url = new URL(r.request().url())
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (url.pathname.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (url.pathname.endsWith('/orders')) return json({ data: nums().map(pedido), meta: {} })
    if (url.pathname.endsWith('/dashboard/fila-producao')) return json(nums().map(fila))
    return json({ message: 'simulado' }, 404)
  })
  for (const [largura, altura] of [[1440, 1200], [1440, 800], [390, 800]]) {
    for (total of [14, 5]) {
      await page.setViewportSize({ width: largura, height: altura })
      for (const [tela, regiao] of [['pedidos', 'Lista de pedidos'], ['producao', 'Pedidos na fila']]) {
        await page.goto('http://localhost:5173/admin/' + tela)
        const area = page.locator(`[aria-label="${regiao}"] ul`)
        await area.locator('li').first().waitFor()
        await page.waitForTimeout(700)
        res[`${tela} ${largura}x${altura} total${total}`] = await area.evaluate((u) => {
          const c = u.getBoundingClientRect()
          const inteiros = [...u.children].filter((li) => li.getBoundingClientRect().bottom <= c.bottom + 1).length
          return `visiveis=${inteiros} rola=${u.scrollHeight > u.clientHeight + 1}`
        })
        if (total === 14 && altura !== 800) await page.screenshot({ path: `${out}limite-${tela}.png` })
      }
    }
  }
  return res
}
