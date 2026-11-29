// Miniaturas da fila na Visão geral, API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/ficha-sem-personalizacao/'
  const base = 'http://localhost:5173'
  const res = { telas: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const arte = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#e0f2fa"/></svg>')
  const pedido = (n, productName, variantName, previewId = null) => ({ id: 'p' + n, numero: '#LAY-' + n, cliente: 'Ana Souza', produto: productName, quantidade: 1, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId, primeiroItem: { productName, variantName } })
  const fila = [
    pedido(1, 'Caneca com alça e interior de cor', 'Azul'),
    pedido(2, 'Carregador turbo USB-C 20 W', 'Preto / Sem cabo'),
    pedido(3, 'Copo térmico', 'Branco', 'a1'),
    pedido(10, 'Caneca de porcelana 325 ml', 'Branco'),
    pedido(4, 'Produto que saiu do catálogo', null),
  ]
  const visao = { indicadores: [], vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: false, rotuloParcial: '', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] }, status: [], fila, alertas: [] }
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('vendas-recentes')) return json([])
    if (u.includes('contadores-menu')) return json({ producao: 4, estoque: 0 })
    if (u.includes('visao-geral')) return json(visao)
    if (u.includes('art-files')) return json({ url: arte })
    return json({ message: 'simulado' }, 404)
  })
  for (const largura of [1440, 390]) {
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto(base + '/admin')
    const tabela = page.getByRole('table', { name: 'Fila de produção' })
    await tabela.waitFor()
    await page.waitForTimeout(1000)
    await tabela.screenshot({ path: `${out}visao-${largura}.png` })
    res.telas.push({ largura, svgs: await tabela.locator('tbody tr').evaluateAll((trs) => trs.map((t) => t.querySelectorAll('td:first-child svg, td:first-child img').length)), sobra: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) })
  }
  return res
}
