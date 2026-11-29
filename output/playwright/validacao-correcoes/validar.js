// Validação das telas com a API simulada (nada é gravado no banco).
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/validacao-correcoes/'
  const base = 'http://localhost:5173'
  const res = { telas: [], fluxos: [], erros: [] }
  let tela = ''
  page.on('pageerror', (e) => res.erros.push(`${tela}: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${tela}: ${m.text().slice(0, 200)}`)
  })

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
    fila, alertas: [],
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

  async function medir(nome, largura) {
    const m = await page.evaluate(() => {
      const visivel = (el) => {
        const r = el.getBoundingClientRect()
        const s = getComputedStyle(el)
        return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !el.closest('[inert], .sr-only')
      }
      const pequenas = new Set()
      const caixaAlta = new Set()
      for (const el of document.querySelectorAll('body *')) {
        const texto = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join('')
        if (!texto || el.closest('svg') || !visivel(el)) continue
        const s = getComputedStyle(el)
        if (parseFloat(s.fontSize) < 12) pequenas.add(`${texto.slice(0, 30)} (${s.fontSize})`)
        if (s.textTransform === 'uppercase') caixaAlta.add(texto.slice(0, 30))
      }
      const alvos = []
      for (const el of document.querySelectorAll('a[href], button, input, select, textarea, [role="button"]')) {
        const alvo = el.matches('input[type=radio], input[type=checkbox]') ? (el.closest('label') ?? el) : el
        if (!visivel(alvo) || el.disabled || el.classList.contains('pular-conteudo') || alvo.closest('p')) continue
        const r = alvo.getBoundingClientRect()
        if (r.width < 43.5 && r.height < 43.5 ? true : r.height < 43.5) alvos.push(`${(el.getAttribute('aria-label') || el.textContent || el.name || el.tagName).trim().slice(0, 28)} ${Math.round(r.width)}x${Math.round(r.height)}`)
      }
      return { overflow: document.documentElement.scrollWidth - window.innerWidth, pequenas: [...pequenas].slice(0, 8), caixaAlta: [...caixaAlta].slice(0, 8), alvos: [...new Set(alvos)].slice(0, 14) }
    })
    res.telas.push({ nome, largura, ...m })
  }

  async function ver(nome, caminho, largura, preparar) {
    tela = `${nome}@${largura}`
    await page.setViewportSize({ width: largura, height: largura < 800 ? 844 : 900 })
    await page.goto(base + caminho)
    await page.waitForTimeout(1600)
    try {
      if (preparar) await preparar()
      await medir(nome, largura)
      await page.screenshot({ path: `${out}${nome}-${largura}.png` })
    } catch (e) {
      res.erros.push(`${tela}: ${e.message.split('\n')[0]}`)
    }
  }

  const carrinho = [{ id: 'i1', produtoId: 'caneca-branca', corId: 'branco', unidades: 1, adicionadoEm: 1, personalizacao: { resumo: 'com 1 texto', observacoes: 'sem pressa', arte: { chaveHd: 'x', chavePreview: 'y', miniatura: arte, largura: 100, altura: 60, enviadaEm: Date.now() } } }, { id: 'i2', produtoId: 'caneca-branca', corId: 'branco', unidades: 2, adicionadoEm: 2, personalizacao: null }]
  await page.goto(base + '/catalogo')
  await page.evaluate((c) => { localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)); sessionStorage.clear() }, carrinho)

  const checkout = async () => {
    await page.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first().click()
    await page.waitForTimeout(2200)
    await page.locator('input[value="ENTREGA"]').check()
    await page.waitForTimeout(700)
    await page.locator('[data-campo="cidade"]').click()
    await page.getByRole('option', { name: 'João Pessoa', exact: true }).click()
    await page.locator('[data-campo="bairro"]').click()
    await page.getByRole('option', { name: 'Manaíra', exact: true }).click()
    await page.locator('[data-campo="bairro"]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(500)
  }

  for (const largura of [390, 1440]) {
    await ver('catalogo', '/catalogo', largura)
    await ver('produto-facil', '/produto/caneca-branca', largura)
    await ver('produto-livre', '/produto/caneca-branca?modo=livre', largura, async () => {
      await page.getByRole('button', { name: '+ Texto' }).click()
      await page.keyboard.type('Layne')
      await page.waitForTimeout(500)
    })
    await ver('sacola', '/carrinho', largura)
    await ver('checkout', '/carrinho', largura, checkout)
    if (largura === 390) res.fluxos.push('frete JP: ' + (await page.locator('aside[aria-label="Resumo do pedido"] dl').innerText()).replace(/\n/g, ' | '))
    await ver('pedido', '/pedido/abc', largura)
    await ver('pedido-invalido', '/pedido/invalido', largura)
    travar = true
    await ver('carregando', '/pedido/lento', largura)
    travar = false
    await ver('nao-encontrado', '/nao-existe', largura)
    logado = false
    await ver('login', '/admin/login', largura)
    logado = true
    await ver('visao-geral', '/admin', largura)
    await ver('pedidos', '/admin/pedidos', largura)
    await ver('pedido-ficha', '/admin/pedidos?pedido=p1', largura)
    await ver('fila', '/admin/producao', largura)
    await ver('fila-ficha', '/admin/producao?pedido=p1', largura)
    await ver('em-construcao', '/admin/estoque', largura)
  }

  /* ---------- Fluxos de teclado e correções de comportamento ---------- */
  const foco = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName} ${a.getAttribute('aria-label') || a.getAttribute('href') || a.id || a.textContent.trim().slice(0, 30)}` })
  async function fluxo(nome, fn) {
    tela = nome
    try { res.fluxos.push(`${nome}: ${await fn()}`) } catch (e) { res.fluxos.push(`${nome}: FALHOU ${e.message.split('\n')[0]}`) }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await fluxo('busca sem resultado na fila', async () => {
    await page.goto(base + '/admin/producao?busca=zzz')
    await page.waitForTimeout(1500)
    return `mostra "Fila zerada"? ${await page.getByText('Fila zerada').count()}`
  })
  await fluxo('voltar da ficha (pedidos)', async () => {
    await page.goto(base + '/admin/pedidos')
    await page.waitForTimeout(1500)
    await page.locator('a[href*="pedido=p1"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    const aoAbrir = await foco()
    await page.getByRole('button', { name: /voltar à lista/i }).press('Enter')
    await page.waitForTimeout(700)
    return `ao abrir=${aoAbrir} | ao voltar=${await foco()}`
  })
  await fluxo('voltar da ficha (fila)', async () => {
    await page.goto(base + '/admin/producao')
    await page.waitForTimeout(1500)
    await page.locator('a[href*="pedido=p1"]').focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    const aoAbrir = await foco()
    await page.getByRole('button', { name: /voltar à fila/i }).press('Enter')
    await page.waitForTimeout(700)
    return `ao abrir=${aoAbrir} | ao voltar=${await foco()}`
  })
  await fluxo('download da arte', async () => {
    // Os downloads ficam na ficha da fila e só aparecem depois de iniciada a produção.
    await page.goto(base + '/admin/producao?pedido=p1')
    await page.waitForTimeout(1500)
    const botao = page.getByRole('button', { name: 'Arte em alta (PNG)' })
    const antes = await botao.count()
    pedido.status = fila[0].status = 'EM_PRODUCAO'
    try {
      await page.reload()
      await botao.waitFor({ timeout: 8000 })
      const [download] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), botao.click()])
      return `antes de produzir: ${antes} botão | arquivo ${download.suggestedFilename()} | prévia=${await page.getByRole('img', { name: /arte final/i }).count()}`
    } finally {
      pedido.status = fila[0].status = 'RECEBIDO'
    }
  })
  await fluxo('sair pelo menu', async () => {
    await page.setViewportSize({ width: 1440, height: 900 })
    logado = true
    await page.goto(base + '/admin')
    await page.waitForTimeout(1500)
    await page.locator('nav[aria-label="Menu do painel"] button').click()
    await page.waitForTimeout(900)
    return `url=${page.url().replace(base, '')} | logado=${logado}`
  })
  await fluxo('foco após erro de login', async () => {
    logado = false
    await page.goto(base + '/admin/login')
    await page.waitForTimeout(1200)
    await page.locator('#login-email').fill('teste@example.com')
    await page.locator('#login-senha').fill('errada')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    return await foco()
  })
  await fluxo('foco ao remover item', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base + '/catalogo')
    await page.evaluate((c) => localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)), carrinho)
    await page.goto(base + '/carrinho')
    await page.waitForTimeout(1500)
    await page.locator('[data-remover]').first().press('Enter')
    await page.waitForTimeout(500)
    const um = await foco()
    await page.locator('[data-remover]').first().press('Enter')
    await page.waitForTimeout(500)
    return `1º=${um} | último=${await foco()}`
  })
  await fluxo('teclado no editor', async () => {
    await page.goto(base + '/produto/caneca-branca?modo=livre')
    await page.waitForTimeout(2500)
    await page.getByRole('button', { name: '+ Texto' }).click()
    await page.keyboard.type('Oi')
    await page.waitForTimeout(500)
    const alca = page.getByRole('button', { name: /no produto/ })
    await alca.focus()
    const a = await alca.boundingBox()
    for (const k of ['Shift+ArrowDown', '+', '+', '+']) await page.keyboard.press(k)
    await page.waitForTimeout(300)
    const b = await alca.boundingBox()
    await page.evaluate(() => window.scrollTo(0, 900))
    await page.waitForTimeout(500)
    const topo = (await page.locator('section[aria-label="Prévia do produto"]').boundingBox()).y
    return `y ${Math.round(a.y)}->${Math.round(b.y)}, largura ${Math.round(a.width)}->${Math.round(b.width)}, prévia presa no topo (y=${Math.round(topo)})`
  })
  return res
}
