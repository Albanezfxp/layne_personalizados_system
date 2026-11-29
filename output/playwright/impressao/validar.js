// Validação da arte de impressão com a API simulada (nada é gravado no banco nem no R2).
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=output/playwright/impressao/validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/impressao/'
  const base = 'http://localhost:5173'
  const res = { passos: [], erros: [] }
  let passo = ''
  page.on('pageerror', (e) => res.erros.push(`${passo}: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${passo}: ${m.text().slice(0, 200)}`)
  })

  const enviados = new Map()
  let contador = 0
  let pedido = null
  let arteAdmin = null
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route('**/r2-falso/**', async (r) => {
    const chave = new URL(r.request().url()).pathname.split('/r2-falso/')[1]
    if (r.request().method() === 'PUT') {
      enviados.set(chave, { corpo: r.request().postDataBuffer(), tipo: r.request().headers()['content-type'] })
      return r.fulfill({ status: 200, body: '' })
    }
    return r.fulfill({ status: 200, contentType: 'image/png', body: arteAdmin })
  })
  await page.route('**/api/**', (r) => {
    const u = new URL(r.request().url()).pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('rascunho-url')) {
      const chave = `a${++contador}`
      return json({ chave, url: `${base}/r2-falso/${chave}` })
    }
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('art-files')) return json({ url: `${base}/r2-falso/hd` })
    if (u.includes('visao-geral')) return json({ indicadores: [], vendas: { titulo: 'Vendas', descricao: '', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] }, status: [], alertas: [], fila: [{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Copo térmico', quantidade: 3, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: 'a2' }] })
    if (u.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
    if (u.includes('fila-producao')) return json([{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: pedido.items[0].productName, quantidade: pedido.items[0].quantity, entrega: 'RETIRADA', status: 'RECEBIDO', prazo: null, previewId: 'a2' }])
    if (/orders\/p1/.test(u)) return json(pedido)
    return json({ message: 'simulado' }, 404)
  })

  async function etapa(nome, fn) {
    passo = nome
    try { res.passos.push({ nome, ...(await fn()) }) } catch (e) { res.erros.push(`${nome}: ${e.message.split('\n')[0]}`) }
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(base + '/catalogo')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })

  // Imagem do cliente assimétrica: esquerda vermelha, direita azul.
  const fotoBase64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 1400; c.height = 700
    const g = c.getContext('2d')
    g.fillStyle = '#ff0000'; g.fillRect(0, 0, 700, 700)
    g.fillStyle = '#0000ff'; g.fillRect(700, 0, 700, 700)
    return c.toDataURL('image/png').split(',')[1]
  })
  const foto = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(fotoBase64, 'base64') }

  for (const largura of [390, 1440]) {
    await etapa(`catalogo-${largura}`, async () => {
      await page.setViewportSize({ width: largura, height: 900 })
      await page.goto(base + '/catalogo')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${out}catalogo-${largura}.png`, fullPage: true })
      return { overflow: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) }
    })
    for (const id of ['caneca-branca', 'copo-termico', 'caneca-shop-termica', 'garrafa-termica-glitter', 'azulejo-15x20']) {
      await etapa(`${id}-${largura}`, async () => {
        await page.goto(`${base}/produto/${id}?modo=livre`)
        await page.waitForTimeout(2000)
        await page.locator('input[type=file]').first().setInputFiles(foto)
        await page.waitForTimeout(900)
        await page.screenshot({ path: `${out}${id}-${largura}.png` })
        const modos = await page.locator('[data-tour="modo-impressao"] input[type=radio]').filter({ visible: true }).count()
        return {
          overflow: await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          modos,
          abasLado: await page.locator('[data-tour="abas-lado"]').count(),
        }
      })
    }
  }

  async function montar(id, preparar) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${base}/produto/${id}?modo=livre`)
    await page.waitForTimeout(2000)
    if (preparar) await preparar()
    await page.locator('input[type=file]').first().setInputFiles(foto)
    await page.waitForTimeout(900)
    const antes = new Set(enviados.keys())
    await page.locator('[data-tour="compra"]').getByRole('button', { name: /^Adicionar ·/ }).click()
    await page.waitForTimeout(4000)
    const item = await page.evaluate(() => JSON.parse(localStorage.getItem('layne:carrinho:v1')).at(-1))
    const arte = item.personalizacao.arte
    return {
      item,
      hd: enviados.get(arte.chaveHd)?.corpo,
      resumo: {
        px: `${arte.largura}x${arte.altura}`,
        impressao: item.personalizacao.designJson.impressao,
        originais: arte.originais?.length,
        enviados: [...enviados.keys()].filter((k) => !antes.has(k)).length,
        bytesHd: enviados.get(arte.chaveHd)?.corpo?.length ?? null,
      },
    }
  }

  const casos = [
    { id: 'caneca-branca', quantidade: 3 },
    { id: 'azulejo-15x20', quantidade: 2 },
    { id: 'copo-termico', quantidade: 3, preparar: () => page.locator('input[value="frente-verso"]').check({ force: true }) },
    { id: 'azulejo-30x40', quantidade: 1 },
  ]
  for (const caso of casos) {
    await etapa(`exportar-${caso.id}`, async () => {
      const { item, hd, resumo } = await montar(caso.id, caso.preparar)
      arteAdmin = hd
      pedido = {
        id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '35.00', subtotal: '35.00', shippingFee: '0.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
        customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
        items: [{ id: 'item-0001', productName: caso.id, variantName: 'Branco', unitPrice: '35.00', quantity: caso.quantidade, totalPrice: '35.00', customization: { mode: 'EDITOR_2D', text: null, notes: null, positioningNotes: null, designJson: item.personalizacao.designJson, files: [
          { id: 'a1', type: 'FINAL_HD', mimeType: 'image/png', sizeBytes: hd?.length ?? 1, width: item.personalizacao.arte.largura, height: item.personalizacao.arte.altura },
          { id: 'a2', type: 'PREVIEW', mimeType: 'image/jpeg', sizeBytes: 1, width: null, height: null },
          { id: 'a3', type: 'ORIGINAL', mimeType: 'image/png', sizeBytes: foto.buffer.length, width: 1400, height: 700 },
        ] } }],
        payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [],
      }
      if (!hd) return resumo
      for (const largura of [390, 1440]) {
        await page.setViewportSize({ width: largura, height: 900 })
        await page.goto(base + '/admin/producao?pedido=p1')
        await page.waitForTimeout(1800)
        await page.screenshot({ path: `${out}ficha-${caso.id}-${largura}.png`, fullPage: true })
        resumo[`overflow${largura}`] = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      }
      const botao = page.getByRole('button', { name: /arquivo para impressora/i })
      resumo.botaoHabilitado = await botao.isEnabled()
      if (resumo.botaoHabilitado) {
        const espera = page.waitForEvent('download', { timeout: 20000 })
        await botao.click()
        const d = await espera
        resumo.arquivo = d.suggestedFilename()
        await d.saveAs(`${out}${caso.id}.pdf`)
      }
      return resumo
    })
  }
  await etapa('fila', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(base + '/admin')
    const miniatura = page.locator('table img').first()
    await miniatura.waitFor({ timeout: 15000 })
    await miniatura.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${out}fila-1440.png` })
    return { miniatura: true }
  })
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  return res
}
