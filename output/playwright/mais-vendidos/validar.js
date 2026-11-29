// Card "Produtos mais vendidos" da Visão geral, com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/mais-vendidos/'
  const base = 'http://localhost:5173'
  const res = { telas: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  const produtos = [
    { nome: 'Caneca branca de porcelana', quantidade: 42, valorCentavos: 167580 },
    { nome: 'Copo long drink', quantidade: 30, valorCentavos: 36000 },
    { nome: 'Xícara de chá personalizada com pires e nome comprido para testar a quebra', quantidade: 12, valorCentavos: 59880 },
    { nome: 'Squeeze de alumínio', quantidade: 8, valorCentavos: 31920 },
    { nome: 'Item antigo sem desenho', quantidade: 1, valorCentavos: 990 },
  ]
  let maisVendidos = produtos
  const visao = () => ({
    indicadores: [{ id: 'f', rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' }],
    vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
    status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 2 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
    fila: [{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca branca de porcelana', quantidade: 1, entrega: 'ENTREGA', status: 'RECEBIDO', prazo: null, previewId: null }],
    alertas: [{ id: 'estoque', titulo: 'Estoque baixo', apoio: 'Caneca', quantidade: 1, href: '/admin/estoque', icone: 'estoque', tom: 'rosa' }],
    maisVendidos,
  })
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url()).pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('visao-geral')) return json(visao())
    if (u.includes('contadores-menu')) return json({ producao: 2, estoque: 1 })
    if (u.includes('vendas-recentes') || u.includes('fila-producao')) return json([])
    return json({ message: 'simulado' }, 404)
  })
  for (const [nome, largura, lista] of [['cheio', 1440, produtos], ['cheio', 900, produtos], ['cheio', 390, produtos], ['vazio', 1440, []]]) {
    maisVendidos = lista
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto(base + '/admin')
    const titulo = page.getByRole('heading', { name: 'Produtos mais vendidos' })
    await titulo.waitFor()
    await page.waitForTimeout(1200)
    const card = page.locator('article', { has: titulo })
    await card.screenshot({ path: `${out}card-${nome}-${largura}.png` })
    await page.screenshot({ path: `${out}tela-${nome}-${largura}.png`, fullPage: true })
    res.telas.push({
      nome, largura,
      sobra: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      itens: await card.locator('li').count(),
      atencao: await page.getByText('Precisa de atenção').count(),
    })
  }
  return res
}
