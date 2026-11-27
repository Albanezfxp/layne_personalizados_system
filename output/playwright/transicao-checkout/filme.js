// Filma a ida (e a volta) entre sacola e checkout e monta uma folha de quadros.
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/transicao-checkout/'
  const base = 'http://localhost:5173'
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  const carrinho = ['copo-termico', 'caneca-shop-termica'].map((produtoId, n) => ({ id: 'i' + n, produtoId, corId: 'branco', unidades: n + 1, adicionadoEm: n, personalizacao: null }))
  const cdp = await page.context().newCDPSession(page)
  let quadros = []
  cdp.on('Page.screencastFrame', (f) => {
    quadros.push({ t: f.metadata.timestamp, d: f.data })
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })

  async function folha(nome, largura, colunas) {
    const t0 = quadros[0]?.t ?? 0
    const escolhidos = []
    let prox = 0
    for (const q of quadros) {
      const t = (q.t - t0) * 1000
      if (t >= prox) { escolhidos.push({ t: Math.round(t), d: q.d }); prox = t + 90 }
    }
    const p = await page.context().newPage()
    await p.setViewportSize({ width: 1600, height: 900 })
    await p.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${colunas},1fr);gap:6px;font:14px sans-serif">${escolhidos
      .map((q) => `<figure style="margin:0;color:#fff">${q.t}ms<img style="width:100%;display:block" src="data:image/jpeg;base64,${q.d}"></figure>`)
      .join('')}</body>`)
    await p.screenshot({ path: `${out}${nome}-${largura}.png`, fullPage: true })
    await p.close()
  }

  async function filmar(nome, largura, acao, colunas) {
    quadros = []
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 })
    await page.waitForTimeout(200)
    await acao()
    await page.waitForTimeout(2800)
    await cdp.send('Page.stopScreencast')
    await folha(nome, largura, colunas)
  }

  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: largura < 800 ? 844 : 900 })
    await page.goto(base + '/catalogo')
    await page.evaluate((c) => { localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)); sessionStorage.clear() }, carrinho)
    await page.goto(base + '/carrinho')
    await page.waitForTimeout(1500)
    const colunas = largura < 800 ? 9 : 4
    await filmar('ida', largura, () => page.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first().click(), colunas)
    await filmar('volta', largura, () => page.getByRole('button', { name: 'Editar sacola' }).click(), colunas)
  }
  return 'ok'
}
