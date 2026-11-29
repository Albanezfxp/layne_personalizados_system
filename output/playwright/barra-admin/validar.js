// Barra fixa do painel (sino, perfil, Sair) com a API simulada (nada é gravado no banco).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/barra-admin/'
  const base = 'http://localhost:5173'
  const res = { telas: [], passos: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(m.text().slice(0, 200)) })
  const arte =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#e0f2fa"/><text x="100" y="70" font-size="36" text-anchor="middle" fill="#00689a">Arte</text></svg>')
  const areas = [
    { cidade: 'Cabedelo', bairro: 'Camboinha', valor: '6.00' },
    { cidade: 'Cabedelo', bairro: 'Centro', valor: '5.00' },
    { cidade: 'João Pessoa', bairro: 'Manaíra', valor: '10.00', aConfirmar: true },
  ]
  const pedido = {
    id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'ENTREGA', createdAt: new Date().toISOString(), notes: null, addressCity: 'Cabedelo', addressState: 'PB',
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [{ id: 'item-0001', productName: 'Caneca branca de porcelana', variantName: 'Branca', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', previewUrl: arte, customization: { mode: 'EDITOR_2D', text: 'Layne', notes: 'sem pressa', positioningNotes: null, designJson: {}, files: [
      { id: 'a1', type: 'FINAL_HD', mimeType: 'image/png', sizeBytes: 120000, width: 1800, height: 900 },
      { id: 'a2', type: 'PREVIEW', mimeType: 'image/jpeg', sizeBytes: 20000, width: null, height: null },
    ] } }],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [{ id: 'h', fromStatus: null, toStatus: 'RECEBIDO', changedBy: null, createdAt: new Date().toISOString() }],
  }
  const fila = [{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca branca de porcelana', quantidade: 1, entrega: 'ENTREGA', status: 'RECEBIDO', prazo: '2020-01-01', previewId: 'a2' }]
  const visao = {
    indicadores: [
      { id: 'f', rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' },
      { id: 'p', rotulo: 'Pedidos em aberto', valor: 1, formato: 'numero', apoio: 'Nenhum Pix aguardando pagamento', icone: 'pedidos', tom: 'azul' },
    ],
    vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
    status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 2 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
    fila, alertas: [{ id: 'atraso', titulo: 'Pedidos atrasados', apoio: 'Produzir hoje', quantidade: 1, href: '/admin/producao', icone: 'pedidos', tom: 'rosa' }],
  }

  let logado = true
  let travar = false
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url()).pathname + new URL(r.request().url()).search
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (travar && u.includes('tracking')) return
    if (u.includes('area-entrega')) return json(areas)
    if (u.includes('auth/me')) return logado ? json({ usuario: { email: 'teste@example.com' } }) : json({}, 401)
    if (u.includes('auth/logout')) { logado = false; return r.fulfill({ status: 204 }) }
    if (u.includes('auth/login')) return json({ message: 'E-mail ou senha incorretos.' }, 401)
    if (u.includes('tracking/invalido')) return json({}, 404)
    if (u.includes('tracking')) return json(pedido)
    if (u.includes('art-files')) return json({ url: arte })
    if (u.includes('visao-geral')) return json(visao)
    if (u.includes('contadores-menu')) return json({ producao: 2, estoque: 0 })
    if (u.includes('fila-producao')) return json(fila)
    if (/orders\/p1/.test(u)) return json(pedido)
    if (/\/orders\?/.test(u)) return json({ data: [{ ...pedido, customer: { id: 'c', name: 'Ana Souza' } }], meta: { total: 1 } })
    return json({ message: 'simulado' }, 404)
  })

  const sino = page.getByRole('button', { name: /^Notificações/ })
  const sair = page.getByRole('button', { name: 'Sair', exact: true })
  for (const largura of [1440, 900, 390]) {
    await page.setViewportSize({ width: largura, height: 800 })
    await page.goto(base + '/admin')
    await sino.waitFor()
    await page.evaluate(() => { window.__sino = document.querySelector('button[aria-label^="Notificações"]') })
    for (const [nome, rota] of [['visao', '/admin'], ['pedidos', '/admin/pedidos'], ['fila', '/admin/producao'], ['construcao', '/admin/estoque']]) {
      // navegação interna, sem recarregar
      await page.locator(`nav a[href="${rota}"]`).first().click()
      await page.waitForTimeout(1500)
      const topo = await page.screenshot({ path: `${out}${nome}-${largura}.png` }).then(() => page.evaluate(() => {
        const s = document.querySelector('button[aria-label^="Notificações"]')
        const r = s.getBoundingClientRect()
        return { mesmoSino: s === window.__sino, sinos: document.querySelectorAll('button[aria-label^="Notificações"]').length, x: Math.round(r.x), y: Math.round(r.y), sobra: document.documentElement.scrollWidth - innerWidth, rolagem: document.documentElement.scrollHeight - innerHeight, rotulo: s.getAttribute('aria-label') }
      }))
      await page.mouse.move(largura / 2, 500)
      await page.mouse.wheel(0, 2000)
      await page.waitForTimeout(600)
      topo.yRolado = Math.round((await sino.boundingBox()).y)
      if (topo.rolagem > 0) await page.screenshot({ path: `${out}${nome}-${largura}-rolado.png` })
      await page.evaluate(() => scrollTo(0, 0))
      await sino.click()
      await page.waitForTimeout(500)
      topo.painelPorCima = await page.getByRole('dialog', { name: 'Notificações' }).evaluate((el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) })
      if (nome === 'visao' || nome === 'fila') await page.screenshot({ path: `${out}${nome}-${largura}-sino.png` })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
      res.telas.push({ nome, largura, ...topo })
    }
  }
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto(base + '/admin')
  await sino.waitFor()
  res.passos.push(`botões Sair: ${await sair.count()}`)
  await page.mouse.move(700, 400)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}recolhido-1440.png`, clip: { x: 0, y: 0, width: 400, height: 160 } })
  await sair.click()
  await page.waitForTimeout(1000)
  res.passos.push(`sair: ${page.url().replace(base, '')}`)
  return res
}
