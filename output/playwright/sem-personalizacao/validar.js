// "Só a caneca (sem personalização)" no modo fácil. API, R2 e ViaCEP simulados: nada é gravado.
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=output/playwright/sem-personalizacao/validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/sem-personalizacao/'
  const base = 'http://localhost:5173'
  const res = { telas: {}, erros: [], bloqueados: [] }
  let passo = ''
  let chamadas = []
  page.on('pageerror', (e) => res.erros.push(`${passo}: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${passo}: ${m.text().slice(0, 200)}`)
  })
  await page.unrouteAll({ behavior: 'ignoreErrors' })

  /* Tudo que não é o Vite local fica de fora (backend, R2, ViaCEP); só as fontes passam. */
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url())
    if ((u.hostname === 'localhost' && u.port === '5173') || /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || /^(data|blob):/.test(u.protocol))
      return r.continue()
    res.bloqueados.push(u.host)
    return r.abort()
  })

  const item = (n, productName, variantName, customization = null) => ({ id: `item-000${n}`, productName, variantName, unitPrice: '35.00', quantity: 1, totalPrice: '35.00', customization })
  const pedido = {
    id: 'p1', number: 12, status: 'EM_PRODUCAO', paymentStatus: 'PAGO', total: '115.00', subtotal: '115.00', shippingFee: '0.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: 'Retiro no sábado',
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [
      item(1, 'Caneca branca de porcelana', 'Branco'),
      item(2, 'Caneca com alça de coração', 'Branco', { mode: 'EDITOR_2D', text: 'com 1 texto', notes: 'caprichar', positioningNotes: null, designJson: { v: 1 }, files: [{ id: 'f1', type: 'FINAL_HD', mimeType: 'image/png', sizeBytes: 120000, width: 2480, height: 1146 }] }),
      item(3, 'Produto que saiu do catálogo', null),
    ],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [],
  }

  await page.route('**/api/**', (r) => {
    const req = r.request()
    const u = new URL(req.url())
    const caminho = u.pathname.replace(/^.*\/api/, '')
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (req.method() !== 'GET') {
      let corpo = null
      try { corpo = req.postDataJSON() } catch { /* sem corpo */ }
      chamadas.push({ metodo: req.method(), caminho, corpo })
    }
    if (caminho === '/storage/rascunho-url') return json({ chave: `rascunhos/${chamadas.length}.png`, url: `${base}/r2-falso/x` })
    if (caminho.includes('area-entrega') || caminho.includes('shipping')) return json([])
    if (caminho === '/customers/upsert') return json({ id: 'cli-1' })
    if (caminho === '/orders' && req.method() === 'POST') return json({ id: 'ped-1', number: 99, trackingToken: 'tok', total: '70.00' })
    if (caminho === '/order-items') return json({ id: 'it-1' })
    if (caminho.includes('notify-received')) return json({})
    if (caminho === '/item-customizations') return json({ id: 'cust-1' })
    if (caminho.startsWith('/art-files')) return json({ id: 'art-1' })
    if (caminho === '/payments') return json({ id: 'pag-1' })
    if (caminho.includes('mark-paid')) return json({})
    if (caminho.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (caminho.includes('vendas-recentes')) return json([])
    if (caminho.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
    if (caminho.includes('fila-producao')) return json([{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca', quantidade: 3, entrega: 'RETIRADA', status: 'EM_PRODUCAO', prazo: null, previewId: null }])
    if (caminho === '/orders') return json({ data: [pedido] })
    if (caminho === '/orders/p1') return json(pedido)
    return json({ message: 'simulado' }, 404)
  })
  await page.route('**/r2-falso/**', (r) => r.fulfill({ status: 200, body: '' }))

  const compra = page.locator('[data-tour="compra"]')
  const adicionar = page.getByRole('button', { name: /^(Adicionar ·|Enviando arte)/ })
  const continuar = page.getByRole('button', { name: 'Continuar', exact: true })
  const liso = page.locator('input[value="sem-arte"]')
  /** Centraliza o rádio na área livre (abaixo da prévia presa no topo do celular) e toca nele; anota o que o cobrir. */
  const marcar = async (alvo) => {
    await alvo.evaluate((e) => e.scrollIntoView({ block: 'end' }))
    await page.evaluate(() => window.scrollBy(0, 140))
    await page.waitForTimeout(400)
    const coberto = await alvo.evaluate((e) => {
      const c = e.getBoundingClientRect()
      const topo = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2)
      return topo === e ? null : `${e.value || e.name} em y=${Math.round(c.y)} sob ${topo?.tagName}.${topo?.getAttribute('class')}`
    })
    if (coberto) (res.cobertos ??= []).push(`${passo}: ${coberto}`)
    await alvo.check({ force: true })
  }
  const nome = page.locator('input[placeholder="Ex.: Ana Clara"]')
  const abrir = async (caminho) => {
    await page.goto(base + caminho)
    await page.waitForTimeout(1500)
  }
  /** Pixels pintados na arte, tracejados da área e textos do painel. */
  const previa = async () => {
    await page.waitForTimeout(700)
    return page.evaluate(() => {
      const canvas = document.querySelector('[data-tour="previa-3d"] canvas')
      let pintados = 0
      if (canvas) {
        const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
        for (let i = 3; i < d.length; i += 4) if (d[i]) pintados++
      }
      return {
        pintados,
        tracejado: document.querySelectorAll('[data-tour="previa-3d"] [class*="areaImpressao"], [data-tour="previa-3d"] [class*="veu"]').length,
        dica: document.querySelector('[class*="dicaGiro"]')?.textContent,
      }
    })
  }
  const painel = async () => ({
    opcao: await liso.count(),
    marcada: (await liso.count()) ? await liso.isChecked() : null,
    marcados: await page.locator('input[type=radio][name$="-estilo"]:checked').count(),
    contagem: await page.getByText(/^Passo \d de 3$/).count(),
    etapas: await page.getByRole('list', { name: 'Etapas' }).count(),
    continuar: await continuar.count(),
    compra: await compra.count(),
    seletor: await page.locator('[data-tour="seletor-fluxo"] label').first().innerText(),
    sobra: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  })
  const sacola = () => page.evaluate(() => JSON.parse(localStorage.getItem('layne:carrinho:v1') || '[]'))
  const itensDaSacola = async () => {
    const bruto = await sacola()
    const lista = Array.isArray(bruto) ? bruto : bruto.itens
    return (lista || []).map((i) => ({ p: i.produtoId, un: i.unidades, per: i.personalizacao && { resumo: i.personalizacao.resumo, obs: i.personalizacao.observacoes, arte: Boolean(i.personalizacao.arte) } }))
  }
  const limpar = () => page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  const clicarAdicionar = async () => {
    await adicionar.click()
    await page.getByRole('button', { name: /ver sacola/i }).last().waitFor({ timeout: 20000 })
    await page.waitForTimeout(300)
  }
  async function etapa(n, fn) {
    passo = n
    chamadas = []
    try { res.telas[n] = await fn() } catch (e) { res.erros.push(`${n}: ${e.message.split('\n').slice(0, 3).join(' | ')}`) }
  }

  for (const [largura, altura] of [[320, 700], [390, 844], [1440, 900]]) {
    await page.setViewportSize({ width: largura, height: altura })
    await abrir('/catalogo')
    await limpar()

    await etapa(`compra-lisa-${largura}`, async () => {
      await abrir('/produto/caneca-branca')
      const r = { antes: await painel() }
      await marcar(liso)
      r.depois = await painel()
      r.previa = await previa()
      await page.locator('input[value="sem-arte"]').evaluate((e) => e.closest('section').scrollIntoView({ block: 'start' }))
      await page.waitForTimeout(500)
      await page.screenshot({ path: `${out}opcao-${largura}.jpg`, type: 'jpeg', quality: 70 })
      if (largura === 1440) {
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.waitForTimeout(500)
        await page.screenshot({ path: `${out}previa-lisa-1440.jpg`, type: 'jpeg', quality: 70 })
      }
      await clicarAdicionar()
      r.aviso = await page.locator('[class*="regiao"] > div').last().innerText()
      await clicarAdicionar()
      r.sacola = await itensDaSacola()
      await abrir('/carrinho')
      r.rotulo = await page.getByText('Sem personalização', { exact: true }).count()
      r.personalizado = await page.getByText(/Personalizado/).count()
      await page.screenshot({ path: `${out}sacola-${largura}.jpg`, type: 'jpeg', quality: 70 })
      await page.getByRole('button', { name: /Confirmar sacola|Confirmar/ }).filter({ visible: true }).first().click()
      await page.waitForTimeout(1500)
      const mini = page.getByRole('list', { name: 'Itens confirmados' }).filter({ visible: true })
      r.resumo = (await mini.count()) ? await mini.innerText() : 'oculto nesta largura'
      await page.locator('[data-campo="nome"]').fill('Ana Souza')
      await page.locator('[data-campo="whatsapp"]').fill('83999990000')
      await page.locator('[data-campo="email"]').fill('ana@example.com')
      chamadas = []
      await page.getByRole('button', { name: 'Finalizar pedido' }).click()
      await page.getByRole('heading', { name: 'Itens do pedido' }).waitFor({ timeout: 15000 })
      await page.waitForTimeout(1200)
      r.confirmacao = await page.getByRole('heading', { name: 'Itens do pedido' }).locator('..').innerText()
      r.chamadas = chamadas.map((c) => c.caminho)
      r.itemEnviado = chamadas.find((c) => c.caminho === '/order-items')?.corpo
      r.proibidas = chamadas.filter((c) => /item-customizations|art-files|rascunho/.test(c.caminho)).length
      if (largura === 390) await page.screenshot({ path: `${out}confirmacao-390.jpg`, type: 'jpeg', quality: 70, fullPage: true })
      return r
    })

    await etapa(`ida-e-volta-${largura}`, async () => {
      await limpar()
      await abrir('/produto/caneca-alca-interior-cor')
      const r = {}
      await marcar(page.locator('input[value="nome"]'))
      await continuar.click()
      await nome.fill('Layne')
      r.comNome = await previa()
      await page.getByRole('button', { name: 'Voltar' }).first().click()
      await marcar(liso)
      r.lisa = await previa()
      const cores = page.locator('input[name="cor-produto"]')
      await marcar(cores.nth(4))
      await marcar(cores.nth(3))
      r.aposCor = { ...(await previa()), marcada: await liso.isChecked() }
      await marcar(page.locator('[data-tour="seletor-fluxo"] input[value="livre"]'))
      r.livre = await previa()
      await page.getByRole('button', { name: '+ Observações para a Layne' }).click()
      await page.getByPlaceholder(/pode clarear/).fill('obs do livre')
      await marcar(page.locator('[data-tour="seletor-fluxo"] input[value="facil"]'))
      r.voltouFacil = { ...(await painel()), ...(await previa()) }
      await clicarAdicionar()
      r.sacolaLisa = await itensDaSacola()
      r.chamadasLisa = chamadas.map((c) => c.caminho)
      await marcar(page.locator('input[value="nome"]'))
      r.comEstilo = { ...(await painel()), ...(await previa()) }
      await continuar.click()
      r.nomePreservado = await nome.inputValue()
      await continuar.click()
      await clicarAdicionar()
      r.sacolaComArte = await itensDaSacola()
      return r
    })

    await etapa(`livre-${largura}`, async () => {
      await limpar()
      await abrir('/produto/caneca-branca?modo=livre')
      const r = { opcao: await liso.count() }
      await clicarAdicionar()
      r.vazio = await itensDaSacola()
      r.chamadasVazio = chamadas.map((c) => c.caminho)
      await page.getByRole('button', { name: '+ Observações para a Layne' }).click()
      await page.getByPlaceholder(/pode clarear/).fill('quero conversar sobre a arte')
      await clicarAdicionar()
      r.comObs = await itensDaSacola()
      await abrir('/carrinho')
      r.linhas = await page.getByRole('region', { name: 'Itens da sacola' }).locator('li h3').count()
      r.rotuloLiso = await page.getByText('Sem personalização', { exact: true }).count()
      return r
    })

    await etapa(`copo-${largura}`, async () => {
      await abrir('/produto/copo-termico')
      return {
        ...(await painel()),
        titulo: await page.getByRole('heading', { name: 'Como você quer a arte?' }).count(),
      }
    })

    await etapa(`ficha-${largura}`, async () => {
      await abrir('/admin/producao?pedido=p1')
      const r = []
      for (let i = 1; i <= 3; i++) {
        await page.getByRole('button', { name: new RegExp(`^${i} · `) }).click()
        await page.waitForTimeout(500)
        const regiao = page.getByRole('region', { name: i === 2 ? 'Arte final' : 'Produto', exact: true })
        await regiao.waitFor()
        r.push({
          item: i,
          titulo: await regiao.locator('h3').innerText(),
          botoes: await regiao.getByRole('button').allInnerTexts(),
          caixas: await regiao.getByRole('checkbox').count(),
          semArte: await regiao.getByText(/A arte final ainda|Sem arte|Sem preview/).count(),
          cartoes: await page.locator('h3[id^="personalizacao-"]').allInnerTexts(),
          dados: await page.locator('h3[id^="personalizacao-"]').locator('..').innerText(),
          sobra: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        })
        if (largura !== 320 && i < 3) await regiao.locator('xpath=../..').screenshot({ path: `${out}ficha-item${i}-${largura}.jpg`, type: 'jpeg', quality: 70 })
      }
      return r
    })

    await etapa(`pedidos-${largura}`, async () => {
      await abrir('/admin/pedidos?pedido=p1')
      const secao = page.getByRole('region', { name: 'Itens do pedido' })
      await secao.waitFor()
      if (largura !== 320) await secao.screenshot({ path: `${out}pedidos-${largura}.jpg`, type: 'jpeg', quality: 70 })
      return { fotos: await secao.getByRole('img', { name: /sem personalização/ }).count(), texto: await secao.innerText() }
    })
  }
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  res.bloqueados = [...new Set(res.bloqueados)]
  return res
}
