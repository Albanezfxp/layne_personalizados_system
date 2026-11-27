// Carregamentos com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/validacao-correcoes/'
  const base = 'http://localhost:5173'
  const res = []
  let travar = []
  const pedido = { id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', createdAt: new Date().toISOString(), customer: { id: 'c', name: 'Ana Souza' } }
  const visao = { indicadores: [{ id: 'f', rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' }], vendas: { titulo: 'Vendas', descricao: 'No mês', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 4590, pedidos: 1 }] }, status: [{ status: 'RECEBIDO', quantidade: 1 }], fila: [], alertas: [] }
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (b) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) })
    if (travar.some((t) => u.includes(t))) return
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('contadores-menu')) return json({ producao: 0, estoque: 0 })
    if (u.includes('visao-geral')) return json(visao)
    if (/\/orders\?/.test(u)) return json({ data: [pedido], meta: { total: 1 } })
    return json({})
  })
  const medir = () => page.evaluate(() => {
    const g = [...document.querySelectorAll('[role=status] svg')].map((s) => s.parentElement).filter((e) => e.getClientRects().length)
    const cargas = [...document.querySelectorAll('[role=status]')].filter((e) => e.querySelector('svg') && getComputedStyle(e).display !== 'none')
    const nav = document.querySelector('nav[aria-label="Menu do painel"]') || document.querySelector('header')
    const n = nav?.getBoundingClientRect()
    const noTopo = n && document.elementFromPoint(n.x + 30, n.y + 30)
    return { meioDaGota: g.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.y + r.height / 2) + ' de ' + innerHeight }), cargas: cargas.map((e) => { const r = e.getBoundingClientRect(); return (e.parentElement === document.body ? 'pagina' : 'local') + ' ' + Math.round(r.x) + ',' + Math.round(r.y) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + e.textContent }), navNitida: nav ? nav.contains(noTopo) : 'sem nav' }
  })
  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: largura < 800 ? 844 : 900 })
    const caso = async (nome, travados, caminho, acao) => {
      travar = travados
      await page.goto(base + caminho)
      await page.waitForTimeout(3500)
      if (acao) { await acao(); await page.waitForTimeout(600) }
      res.push({ nome, largura, ...(await medir()) })
      await page.screenshot({ path: out + 'overlay-' + nome + '-' + largura + '.png' })
    }
    await caso('visao', ['visao-geral'], '/admin')
    await caso('visao-periodo', ['periodo=hoje'], '/admin', () => page.getByRole('button', { name: 'Hoje' }).click())
    await caso('pedidos', ['/orders?'], '/admin/pedidos')
    await caso('pedidos-ficha', ['orders/p1'], '/admin/pedidos?pedido=p1')
    await caso('fila', ['fila-producao'], '/admin/producao')
    await caso('pedido', ['tracking'], '/pedido/abc')
    await page.goto(base + '/admin/pedidos'); travar = ['orders/p1']; await page.waitForTimeout(3500)
    const m = await page.evaluate(() => { const n = document.querySelector('nav[aria-label="Menu do painel"]').getBoundingClientRect(); return { vao: Math.round(document.querySelector('#conteudo-painel h1').getBoundingClientRect().y - n.bottom) } }); res.push({ nome: 'vao', largura, ...m })
    await page.screenshot({ path: out + 'vao-' + largura + '.png' })
    await caso('visao-periodo-rolado', ['periodo=hoje'], '/admin', async () => { await page.getByRole('button', { name: 'Hoje' }).click(); await page.evaluate(() => scrollTo(0, 500)) })
  }
  return res
}
