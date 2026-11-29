// Simulação "Na caneca" do painel e aviso de foto pequena, com a API simulada (nada é gravado).
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/simulacao-caneca/'
  const base = 'http://localhost:5173'
  const res = { painel: [], loja: [], erros: [] }
  let tela = ''
  page.on('pageerror', (e) => res.erros.push(`${tela}: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${tela}: ${m.text().slice(0, 200)}`)
  })

  // Arquivo de impressão da caneca (21 x 9,7 cm): a frente fica centrada em 75%, o verso em 25%.
  const svg = (corpo, w = 800, h = 370) =>
    'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${corpo}</svg>`)
  // A moldura tem o tamanho exato de um lado (85,4 mm de 210 = 325 px): precisa aparecer inteira.
  const lado = (cx, nome, cor) =>
    `<rect x="${cx - 161}" y="2" width="322" height="366" fill="none" stroke="${cor}" stroke-width="4"/><circle cx="${cx}" cy="130" r="80" fill="${cor}"/><text x="${cx}" y="300" font-size="60" text-anchor="middle" fill="#262626">${nome}</text>`
  const frente = lado(600, 'Frente', '#d61f4c')
  const verso = lado(200, 'Verso', '#0072a8')
  const volta = '<rect x="2" y="2" width="796" height="366" fill="#fff3c4" stroke="#703a9c" stroke-width="4"/>' + frente + verso

  const casos = [
    { nome: 'frente', produto: 'Caneca branca de porcelana', modo: 'frente', arte: svg(frente) },
    { nome: 'verso', produto: 'Caneca branca de porcelana', modo: 'verso', arte: svg(verso) },
    { nome: 'frente-verso', produto: 'Caneca branca de porcelana', modo: 'frente-verso', arte: svg(frente + verso) },
    { nome: 'volta', produto: 'Caneca branca de porcelana', modo: 'volta', arte: svg(volta) },
    { nome: 'renomeada', produto: 'Caneca antiga 325 ml', modo: 'frente', arte: svg(frente) },
    { nome: 'termica', produto: 'Caneca shop térmica', modo: 'frente-verso', impressao: [70, 80, 2], arte: svg('<rect x="2" y="2" width="346" height="396" fill="#fde2e8" stroke="#d61f4c" stroke-width="4"/><rect x="352" y="2" width="346" height="396" fill="#e0f2fa" stroke="#0072a8" stroke-width="4"/>', 700, 400) },
    { nome: 'azulejo', produto: 'Azulejo personalizado 10 × 10 cm', modo: 'frente', impressao: [100, 100, 1], arte: svg('<rect width="400" height="400" fill="#e0f2fa"/>', 400, 400) },
    { nome: 'upload', produto: 'Caneca branca de porcelana', modo: null, arte: svg('<rect width="200" height="120" fill="#e0f2fa"/>', 200, 120) },
  ]
  let caso = casos[0]
  const pedido = () => {
    const [larguraMm, alturaMm, pecas] = caso.impressao ?? [210, 97, 1]
    return {
      id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '41.00', subtotal: '35.00', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
      customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
      items: [{ id: 'item-0001', productName: caso.produto, variantName: 'Branco', unitPrice: '35.00', quantity: 1, totalPrice: '35.00', customization: {
        mode: caso.modo ? 'EDITOR_2D' : 'UPLOAD', text: null, notes: null, positioningNotes: null,
        designJson: caso.modo ? { versao: 1, modo: caso.modo, impressao: { larguraMm, alturaMm, pecas, espelhar: true, tecnica: 'SUBLIMACAO' } } : null,
        files: [
          { id: 'a1', type: 'FINAL_HD', mimeType: 'image/png', sizeBytes: 120000, width: 2480, height: 1146 },
          { id: `a2-${caso.nome}`, type: 'PREVIEW', mimeType: 'image/webp', sizeBytes: 20000, width: null, height: null },
        ] } }],
      payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [],
    }
  }
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('art-files')) return json({ url: caso.arte, validaPorSegundos: 600 })
    if (u.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
    if (u.includes('fila-producao')) return json([{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: caso.produto, quantidade: 1, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: null }])
    if (/orders\/p1/.test(u)) return json(pedido())
    return json({ message: 'simulado' }, 404)
  })

  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 })
    for (caso of casos) {
      tela = `${caso.nome}@${largura}`
      try {
        await page.goto('about:blank')
        await page.goto(base + '/admin/producao?pedido=p1')
        const card = page.locator('section[aria-label="Arte final"]')
        await card.locator('img[alt="Arte final enviada pelo cliente"]').waitFor({ timeout: 8000 })
        const botao = card.getByRole('button', { name: 'Na caneca' })
        if (!(await botao.count())) { res.painel.push(`${tela}: sem "Na caneca"`); continue }
        await botao.click()
        const lados = card.getByRole('group', { name: 'Lado da caneca' }).getByRole('button')
        const nomes = await lados.allInnerTexts()
        for (let i = 0; i < Math.max(1, nomes.length); i++) {
          if (nomes.length) await lados.nth(i).click()
          await page.waitForTimeout(250)
          const sufixo = nomes[i] ? `-${nomes[i].toLowerCase()}` : ''
          await card.screenshot({ path: `${out}${caso.nome}${sufixo}-${largura}.png` })
          const legenda = await card.getByText(/Simulação/).innerText()
          const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          res.painel.push(`${tela}${sufixo}: lados=[${nomes}] sobra=${sobra} | ${legenda.split(' Arte final')[0]}`)
        }
      } catch (e) { res.erros.push(`${tela}: ${e.message.split('\n')[0]}`) }
    }
  }

  /* ---------- Loja: aviso de foto pequena ---------- */
  const fotos = out.replace('output/playwright/simulacao-caneca/', 'output/playwright/simulacao-caneca/fotos/')
  const aviso = async () => (await page.getByText(/Foto pequena|Ótima para imprimir/).innerText())
  await page.setViewportSize({ width: 1440, height: 900 })
  for (const nome of ['300x180', '500x300', '1600x960']) {
    tela = `facil ${nome}`
    try {
      await page.goto(base + '/produto/caneca-branca')
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
      await page.reload()
      await page.getByRole('button', { name: 'Continuar' }).click()
      await page.locator('input[type=file]').setInputFiles(`${fotos}${nome}.png`)
      await page.waitForTimeout(700)
      const foto = await aviso()
      await page.screenshot({ path: `${out}loja-facil-${nome}.png` })
      await page.getByRole('button', { name: 'Voltar', exact: true }).click()
      await page.locator('input[value="foto-fundo"]').check()
      await page.getByRole('button', { name: 'Continuar' }).click()
      res.loja.push(`fácil ${nome}: foto e nome="${foto}" | foto de fundo="${await aviso()}"`)
    } catch (e) { res.erros.push(`${tela}: ${e.message.split('\n')[0]}`) }
  }
  tela = 'livre'
  try {
    await page.goto(base + '/produto/caneca-branca?modo=livre')
    await page.waitForTimeout(1500)
    await page.getByLabel('+ Imagem', { exact: true }).or(page.locator('label:has-text("+ Imagem") input')).first().setInputFiles(`${fotos}500x300.png`)
    await page.waitForTimeout(700)
    const editor = page.getByRole('group', { name: /^Editar/ })
    const detalhe = async () => editor.getByText(/ × .* px/).innerText()
    const antes = await detalhe()
    const tamanho = editor.getByRole('slider', { name: /tamanho/i })
    await tamanho.focus()
    await page.keyboard.press('End')
    await page.waitForTimeout(400)
    const cheio = await detalhe()
    await page.keyboard.press('Home')
    await page.waitForTimeout(400)
    res.loja.push(`livre 500x300: inicial="${antes}" | 100%="${cheio}" | mínimo="${await detalhe()}"`)
  } catch (e) { res.erros.push(`${tela}: ${e.message.split('\n')[0]}`) }
  return res
}
