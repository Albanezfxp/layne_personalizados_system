// Sino de vendas com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/vendas-sino/'
  const base = 'http://localhost:5173'
  const res = { passos: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const venda = (n, min) => ({ id: `p${n}`, numero: `#LAY-${n}`, cliente: 'Ana Souza', valorCentavos: 4590, pagoEm: new Date(Date.now() - min * 60000).toISOString() })
  let vendas = [venda(12, 5)]
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json(vendas)
    if (u.includes('contadores-menu')) return json({ producao: 0, estoque: 0 })
    if (/\/orders\?/.test(u)) return json({ data: [], meta: { total: 0 } })
    return json({ message: 'simulado' }, 404)
  })
  const sino = page.getByRole('button', { name: /^Notificações/ })
  const anotar = async (passo) => res.passos.push(`${passo}: ${await sino.getAttribute('aria-label')}`)
  await page.clock.install()
  await page.goto(base + '/admin/pedidos')
  await page.evaluate(() => localStorage.removeItem('layne:vendas-lidas'))
  await page.reload()
  await sino.waitFor()
  await page.waitForTimeout(800)
  await anotar('ao abrir')
  vendas = [venda(13, 0), ...vendas]
  await page.clock.runFor(31000)
  await page.clock.resume()
  await page.waitForTimeout(800)
  await anotar('depois de 30s com venda nova')
  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: 844 })
    await sino.click()
    await page.waitForTimeout(500)
    const caixa = await page.getByRole('dialog', { name: 'Notificações' }).boundingBox()
    res.passos.push(`painel@${largura}: x=${Math.round(caixa.x)} largura=${Math.round(caixa.width)}`)
    await page.screenshot({ path: `${out}sino-${largura}.png` })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  await sino.click()
  await page.getByRole('button', { name: /Nova venda #LAY-13/ }).click()
  await page.waitForTimeout(800)
  res.passos.push(`clique na venda: ${page.url().replace(base, '')}`)
  await anotar('depois de ler uma')
  await page.goto(base + '/admin/estoque')
  await page.waitForTimeout(1500)
  await anotar('em outra tela, após recarregar')
  await sino.click()
  await page.getByRole('button', { name: 'Marcar todas como lidas' }).click()
  await anotar('marcar todas')
  return res
}
