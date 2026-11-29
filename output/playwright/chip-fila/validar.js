// Chip de pedido novo na Fila de produção, com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/chip-fila/'
  const base = 'http://localhost:5173'
  const res = { passos: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const pedido = (n) => ({ id: `p${n}`, numero: `#LAY-${n}`, cliente: 'Ana Souza', produto: 'Caneca', quantidade: 1, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, primeiroItem: null, previewId: null })
  let fila = Array.from({ length: 12 }, (_, i) => pedido(i + 1))
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json([])
    if (u.includes('contadores-menu')) return json({ producao: 4, estoque: 0 })
    if (u.includes('fila-producao')) return json(fila)
    if (/\/orders\?/.test(u)) return json({ data: [], meta: { total: 0 } })
    return json({ message: 'simulado' }, 404)
  })
  const link = page.getByRole('link', { name: /^Fila de produção/ })
  const piscando = page.locator('[data-novo]')
  const anotar = async (passo) =>
    res.passos.push(`${passo}: menu="${(await link.textContent()).trim()}" piscando=${await piscando.count()}`)
  const passar30s = async () => {
    await page.clock.runFor(31000)
    await page.waitForTimeout(500)
  }

  for (const largura of [1440, 390]) {
    fila = Array.from({ length: 12 }, (_, i) => pedido(i + 1))
    await page.setViewportSize({ width: largura, height: 700 })
    await page.goto(base + '/admin/pedidos')
    await page.evaluate(() => localStorage.removeItem('layne:fila-vistos'))
    await page.clock.install()
    await page.reload()
    await link.waitFor()
    await page.waitForTimeout(800)
    await anotar(`${largura} primeiro acesso`)
    fila = [...fila, pedido(13)]
    await passar30s()
    await anotar(`${largura} chegou 1 fora da tela`)
    await page.screenshot({ path: `${out}chip-${largura}.png` })
    await link.click()
    await piscando.first().waitFor()
    await page.clock.runFor(300)
    await anotar(`${largura} ao entrar`)
    res.passos.push(`${largura} item novo visível: ${await piscando.first().evaluate((el) => { const c = el.getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight })}`)
    await page.screenshot({ path: `${out}flash-${largura}.png` })
    await page.clock.resume()
    await page.waitForTimeout(1600)
    await anotar(`${largura} depois do flash`)
    await page.clock.pauseAt(Date.now() + 600000)
    await page.waitForTimeout(500)
    fila = [...fila, pedido(14)]
    await passar30s()
    await anotar(`${largura} chegou 1 com a tela aberta`)
    await page.clock.resume()
    await page.waitForTimeout(1600)
    await anotar(`${largura} depois do flash`)
    await page.reload()
    await link.waitFor()
    await page.waitForTimeout(1000)
    await anotar(`${largura} recarregou`)
  }
  return res
}
