// URL assinada das miniaturas dentro do lote do painel. API e R2 simulados (nada é gravado no banco).
// Conta as chamadas a GET /art-files/:id/download. "antes" simula o backend antigo (fila sem previewUrl);
// "depois" simula o novo: URL só em visaoGeral.fila, com assinatura diferente a cada resposta.
// Roda com o front em http://localhost:5173, via `playwright-cli run-code --filename=...`
// ou passando a função para uma página do playwright-core (canal msedge).
// O roteamento do Playwright desliga o cache HTTP: aqui se confere a URL usada, não o cache do navegador.
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/url-no-lote/'
  const base = 'http://localhost:5173'
  const res = { telas: [], validade: {}, ficha: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))

  const TOTAL = 15
  let chamadas = [] // ids pedidos em /download
  let imagens = [] // URLs pedidas ao R2
  let lotes = 0
  // "novo" | "antigo" (sem os campos) | "nulo" (storage falhou) | "vencida"
  let modo = 'novo'
  let adiantoServidor = 0

  const pedidoFila = (i, assinar) => {
    const p = {
      id: `p${i}`, numero: `#LAY-${i}`, cliente: `Cliente ${i}`, produto: 'Caneca', quantidade: 1,
      entrega: 'RETIRADA', status: 'EM_PRODUCAO', prazo: null, primeiroItem: { productName: 'Caneca', variantName: null }, previewId: `prev-${i}`,
    }
    if (modo === 'antigo') return p
    if (!assinar || modo === 'nulo') return { ...p, previewUrl: null, previewExpiraEm: null }
    const vence = Date.now() + adiantoServidor + (modo === 'vencida' ? -1000 : 5 * 60 * 1000)
    return { ...p, previewUrl: `https://r2.simulado/prev-${i}.svg?lote=${lotes}`, previewExpiraEm: new Date(vence).toISOString() }
  }
  const fila = (assinar) => Array.from({ length: TOTAL }, (_, i) => pedidoFila(i + 1, assinar))
  const arquivo = (id, type) => ({ id, type, mimeType: 'image/png', sizeBytes: 120000, width: 2000, height: 900 })
  const pedido = (id) => ({
    id, number: Number(id.slice(1)), status: 'EM_PRODUCAO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [{ id: 'item-0001', productName: 'Caneca', variantName: 'Branca', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', customization: { mode: 'EDITOR_2D', text: 'Feliz dia', notes: null, positioningNotes: null, designJson: null, files: [arquivo(`hd-${id.slice(1)}`, 'FINAL_HD'), arquivo(`prev-${id.slice(1)}`, 'PREVIEW')] } }],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }],
    statusHistory: [{ id: 'h', toStatus: 'RECEBIDO', createdAt: new Date().toISOString(), changedBy: null }],
  })
  const visao = () => ({
    indicadores: ['a', 'b', 'c', 'd'].map((id) => ({ id, rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' })),
    vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
    status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 15 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
    fila: fila(true), alertas: [], maisVendidos: [{ nome: 'Caneca branca de porcelana', quantidade: 42, valorCentavos: 167580 }],
  })
  const contadores = { producao: TOTAL, estoque: 0 }

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route('https://r2.simulado/**', (r) => {
    imagens.push(r.request().url())
    return r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="90"><rect width="200" height="90" fill="#d6336c"/></svg>' })
  })
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => {
    const url = new URL(r.request().url())
    const u = url.pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const arte = u.match(/art-files\/([^/]+)\/download/)
    if (arte) {
      chamadas.push(arte[1])
      return json({ url: `https://r2.simulado/${arte[1]}.svg?download=${chamadas.length}` })
    }
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('dashboard/lote')) {
      lotes++
      const partes = (url.searchParams.get('incluir') || '').split(',')
      const corpo = {}
      if (partes.includes('visao-geral')) corpo.visaoGeral = visao()
      if (partes.includes('vendas-recentes')) corpo.vendasRecentes = []
      if (partes.includes('fila-producao')) corpo.filaProducao = fila(false)
      if (partes.includes('contadores-menu')) corpo.contadoresMenu = contadores
      return json(corpo)
    }
    const um = u.match(/orders\/(p\d+)$/)
    if (um) return json(pedido(um[1]))
    if (u.endsWith('/orders')) return json({ data: [pedido('p1')], meta: {} })
    return json({ message: 'simulado' }, 404)
  })

  const esperar = () => page.waitForTimeout(1500)
  const zerar = () => { chamadas = []; imagens = [] }
  const filaNaTela = () => page.getByRole('group', { name: 'Fila de produção' })
  const miniaturas = () => filaNaTela().locator('tbody img')
  const srcs = () => miniaturas().evaluateAll((els) => els.map((e) => e.getAttribute('src')))
  const contar = async () => ({
    download: chamadas.length,
    imagensR2: new Set(imagens.map((u) => new URL(u).pathname)).size,
    miniaturasNaTela: await miniaturas().count(),
  })
  const abrir = async (rota) => {
    zerar()
    await page.goto(base + rota)
    if (rota === '/admin') await filaNaTela().waitFor()
    await esperar()
  }
  const ir = async (rota) => {
    await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')) }, rota)
    if (rota === '/admin') await filaNaTela().waitFor()
    await esperar()
  }
  const rolarTudo = async () => {
    const altura = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y <= altura; y += 300) {
      await page.evaluate((v) => scrollTo(0, v), y)
      await page.waitForTimeout(100)
    }
    for (const linha of await filaNaTela().locator('tbody > tr').all()) {
      await linha.scrollIntoViewIfNeeded()
      await page.waitForTimeout(120)
    }
    await esperar()
  }
  /** Adianta o relógio do navegador (some ao recarregar a página). */
  const adiantar = (ms) => page.evaluate((v) => { const real = Date.now.bind(Date); Date.now = () => real() + v }, ms)
  const CINCO_MIN = 5 * 60 * 1000

  await abrir('/admin') // aquece o servidor de desenvolvimento

  // 1. Antes e depois, em cada tela.
  for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    const linha = { tela: `${w}x${h}` }
    for (const [nome, m] of [['antes', 'antigo'], ['depois', 'novo']]) {
      modo = m
      await abrir('/admin')
      const abertura = await contar()
      await rolarTudo()
      linha[nome] = { abertura, aposRolar: await contar() }
    }
    linha.srcDoLote = (await srcs()).every((s) => s.includes('?lote='))
    // Sai e volta: chega resposta com outra assinatura, a URL de cada arte não muda.
    const primeiras = await srcs()
    const lotesAntes = lotes
    zerar()
    await ir('/admin/pedidos'); await ir('/admin'); await rolarTudo()
    linha.voltar = { ...(await contar()), novasRespostas: lotes - lotesAntes, mesmasUrls: JSON.stringify(await srcs()) === JSON.stringify(primeiras) }
    linha.sobraLateral = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    await filaNaTela().screenshot({ path: `${out}visao-fila-${w}.png` })
    res.telas.push(linha)
  }

  // 2. Validade (celular: parte das miniaturas fica fora da tela).
  await page.setViewportSize({ width: 390, height: 844 })
  modo = 'novo'

  // Vencida no cache e resposta nova: usa a URL nova, sem /download.
  await abrir('/admin'); await rolarTudo()
  const velhas = await srcs()
  adiantoServidor = CINCO_MIN
  await adiantar(CINCO_MIN)
  zerar()
  await ir('/admin/pedidos'); await ir('/admin'); await rolarTudo()
  res.validade.venceuEChegouNova = { ...(await contar()), urlsTrocaram: (await srcs()).every((s, i) => s !== velhas[i] && s.includes('?lote=')) }
  adiantoServidor = 0

  // Venceu antes de a miniatura aparecer: as de fora da tela pedem /download.
  await abrir('/admin')
  const naAbertura = await contar()
  await adiantar(CINCO_MIN)
  await rolarTudo()
  res.validade.venceuForaDaTela = { naAbertura, depois: await contar() }

  // 29 s antes de vencer já conta como vencida (margem de 30 s); 40 s antes, ainda vale.
  for (const [nome, passou] of [['faltando40s', CINCO_MIN - 40_000], ['faltando29s', CINCO_MIN - 29_000]]) {
    await abrir('/admin')
    const antes = await contar()
    await adiantar(passou)
    await rolarTudo()
    res.validade[nome] = { naAbertura: antes.download, aposRolar: chamadas.length }
  }

  for (const [nome, m] of [['respostaVencida', 'vencida'], ['storageFalhou', 'nulo']]) {
    modo = m
    await abrir('/admin'); await rolarTudo()
    res.validade[nome] = await contar()
  }
  modo = 'novo'

  // Relógio do aparelho 1 h atrasado: usa a URL, mas por no máximo 4 min 30 s.
  adiantoServidor = 60 * 60 * 1000
  await abrir('/admin')
  const atrasadoAbertura = await contar()
  await adiantar(CINCO_MIN)
  await rolarTudo()
  res.validade.relogioAtrasado = { naAbertura: atrasadoAbertura, depoisDe5Min: await contar() }
  adiantoServidor = 0

  // 3. Fichas e download explícito.
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    const linha = { tela: `${w}x${h}` }
    await abrir('/admin/producao')
    if (w < 800) { await page.getByRole('link', { name: /LAY-1\b/ }).click(); await esperar() }
    await page.getByRole('img', { name: 'Arte final enviada pelo cliente' }).waitFor()
    linha.aberturaDireta = [...chamadas]

    // Vindo da Visão geral, a ficha aproveita a URL do lote.
    await abrir('/admin')
    zerar()
    await ir('/admin/producao?pedido=p1')
    const arte = page.getByRole('img', { name: 'Arte final enviada pelo cliente' })
    await arte.waitFor()
    linha.vindoDaVisaoGeral = { download: [...chamadas], urlDoLote: (await arte.getAttribute('src')).includes('?lote=') }
    zerar()
    for (let i = 0; i < 2; i++) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Arte em alta (PNG)' }).click()
      await download
      await page.waitForTimeout(400)
    }
    linha.doisDownloads = { chamadas: [...chamadas], arquivos: imagens.map((u) => new URL(u).search) }
    await page.screenshot({ path: `${out}ficha-producao-${w}.png`, fullPage: true })

    zerar()
    await ir('/admin/pedidos?pedido=p1')
    await page.getByRole('img', { name: 'Arte de Caneca' }).waitFor()
    linha.fichaPedido = [...chamadas]
    res.ficha.push(linha)
  }
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  return res
}
