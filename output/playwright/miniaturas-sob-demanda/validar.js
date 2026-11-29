// Miniaturas do painel pedidas sob demanda. API e R2 simulados (nada é gravado no banco).
// Conta as chamadas a GET /art-files/:id/download. "antes" troca o módulo useUrlArte
// pela lógica antiga (busca no efeito, sem cache), só dentro do navegador.
// Roda com o front em http://localhost:5173, via `playwright-cli run-code --filename=...`
// ou passando a função para uma página do playwright-core (canal msedge).
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/miniaturas-sob-demanda/'
  const base = 'http://localhost:5173'
  const res = { abertura: [], fila: [], pedidos: [], cache: {}, erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))

  let chamadas = []
  let falharArte = false
  const TOTAL = 15
  const fila = Array.from({ length: TOTAL }, (_, i) => ({
    id: `p${i + 1}`, numero: `#LAY-${i + 1}`, cliente: `Cliente ${i + 1}`, produto: 'Caneca', quantidade: 1,
    entrega: 'RETIRADA', status: 'EM_PRODUCAO', prazo: null, previewId: `prev-${i + 1}`,
  }))
  const arquivo = (id, type) => ({ id, type, mimeType: 'image/png', sizeBytes: 120000, width: 2000, height: 900 })
  const pedido = (id) => ({
    id, number: Number(id.slice(1)), status: 'EM_PRODUCAO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'RETIRADA', createdAt: new Date().toISOString(), notes: null,
    customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
    items: [{ id: 'item-0001', productName: 'Caneca', variantName: 'Branca', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', customization: { mode: 'EDITOR_2D', text: 'Feliz dia', notes: null, positioningNotes: null, designJson: null, files: [arquivo(`hd-${id.slice(1)}`, 'FINAL_HD'), arquivo(`prev-${id.slice(1)}`, 'PREVIEW')] } }],
    payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }],
    statusHistory: [{ id: 'h', toStatus: 'RECEBIDO', createdAt: new Date().toISOString(), changedBy: null }],
  })
  const visao = {
    indicadores: ['a', 'b', 'c', 'd'].map((id) => ({ id, rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' })),
    vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
    status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 15 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
    fila, alertas: [], maisVendidos: [{ nome: 'Caneca branca de porcelana', quantidade: 42, valorCentavos: 167580 }],
  }
  const contadores = { producao: TOTAL, estoque: 0 }

  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route('https://r2.simulado/**', (r) => r.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="90"><rect width="200" height="90" fill="#d6336c"/></svg>' }))
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => {
    const url = new URL(r.request().url())
    const u = url.pathname
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    const arte = u.match(/art-files\/([^/]+)\/download/)
    if (arte) {
      chamadas.push(arte[1])
      return falharArte ? json({ message: 'falha simulada' }, 500) : json({ url: `https://r2.simulado/${arte[1]}.svg?n=${chamadas.length}` })
    }
    if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
    if (u.includes('dashboard/lote')) {
      const partes = (url.searchParams.get('incluir') || '').split(',')
      const corpo = {}
      if (partes.includes('visao-geral')) corpo.visaoGeral = visao
      if (partes.includes('vendas-recentes')) corpo.vendasRecentes = []
      if (partes.includes('fila-producao')) corpo.filaProducao = fila
      if (partes.includes('contadores-menu')) corpo.contadoresMenu = contadores
      return json(corpo)
    }
    if (u.includes('visao-geral')) return json(visao)
    if (u.includes('vendas-recentes')) return json([])
    if (u.includes('contadores-menu')) return json(contadores)
    if (u.includes('fila-producao')) return json(fila)
    const um = u.match(/orders\/(p\d+)$/)
    if (um) return json(pedido(um[1]))
    if (u.endsWith('/orders')) return json({ data: [pedido('p1')], meta: {} })
    return json({ message: 'simulado' }, 404)
  })

  // Módulo antigo, para a medição de "antes".
  const antigo = (react) => `${react}
import { obterUrlArte } from "/src/features/admin/baixarArte.ts";
export function useUrlArte(arteId) {
  const [estado, setEstado] = useState(null)
  useEffect(() => {
    if (!arteId) return
    let ativo = true
    obterUrlArte(arteId).then((url) => ativo && setEstado({ id: arteId, url })).catch(() => ativo && setEstado({ id: arteId, url: null }))
    return () => { ativo = false }
  }, [arteId])
  const atual = estado && estado.id === arteId ? estado : null
  return { url: atual?.url ?? null, falhou: atual !== null && atual.url === null }
}`
  let linhaReact = ''
  const trocar = (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: antigo(linhaReact) })
  const modulo = (u) => u.pathname === '/src/features/admin/useUrlArte.ts'

  const esperar = () => page.waitForTimeout(1500)
  const contar = () => ({ total: chamadas.length, unicas: new Set(chamadas).size })
  const abrir = async (rota) => {
    chamadas = []
    await page.goto(base + rota)
    // A Visão geral só tem altura depois que os dados chegam.
    if (rota === '/admin') await page.getByRole('group', { name: 'Fila de produção' }).waitFor()
    await esperar()
  }
  const rolarPagina = async () => {
    const altura = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y <= altura; y += 300) {
      await page.evaluate((v) => scrollTo(0, v), y)
      await page.waitForTimeout(120)
    }
    await esperar()
  }
  const rolarLista = async () => {
    const lista = page.getByRole('group', { name: 'Fila de produção' })
    await lista.scrollIntoViewIfNeeded()
    // Linha por linha: rola a lista e a página até cada pedido aparecer.
    for (const linha of await lista.locator('tbody > tr').all()) {
      await linha.scrollIntoViewIfNeeded()
      await page.waitForTimeout(120)
    }
    await esperar()
  }

  await abrir('/admin') // aquece o servidor de desenvolvimento
  // A linha que importa o React no Vite (o hash muda a cada otimização de dependências).
  linhaReact = (await page.evaluate(() => fetch('/src/features/admin/useUrlArte.ts').then((r) => r.text()))).split(String.fromCharCode(10))[0]
  for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    const linha = { tela: `${w}x${h}` }
    await page.route(modulo, trocar)
    await abrir('/admin')
    linha.antes = contar()
    await page.unroute(modulo)
    await abrir('/admin')
    linha.depoisAbertura = contar()
    linha.topoDaListaPx = await page.getByRole('group', { name: 'Fila de produção' }).evaluate((el) => Math.round(el.getBoundingClientRect().top))
    await page.screenshot({ path: `${out}visao-abertura-${w}.png` })
    await rolarPagina()
    linha.aposRolarPagina = contar()
    await rolarLista()
    linha.aposRolarLista = contar()
    linha.imagens = await page.locator('table img').count()
    linha.sobraLateral = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    await page.getByRole('group', { name: 'Fila de produção' }).screenshot({ path: `${out}visao-fila-${w}.png` })
    res.abertura.push(linha)
  }

  // Cache: sair e voltar (navegação no cliente), vencimento e erro.
  const ir = async (rota) => {
    await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')) }, rota)
    await esperar()
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await abrir('/admin')
  await rolarPagina(); await rolarLista()
  res.cache.primeira = contar()
  await ir('/admin/pedidos'); await ir('/admin'); await rolarPagina(); await rolarLista()
  res.cache.aposVoltar = contar()
  res.cache.imagensAposVoltar = await page.locator('table img').count()
  await page.evaluate(() => { const real = Date.now.bind(Date); Date.now = () => real() + 5 * 60 * 1000 })
  chamadas = []
  await ir('/admin/pedidos'); await ir('/admin'); await rolarPagina(); await rolarLista()
  res.cache.depoisDe5Min = contar()
  falharArte = true
  await abrir('/admin'); await rolarPagina()
  res.cache.comErro = { ...contar(), imagens: await page.locator('table img').count() }
  falharArte = false
  chamadas = []
  await ir('/admin/pedidos'); await ir('/admin'); await rolarPagina()
  res.cache.novaTentativaAposErro = { ...contar(), imagens: await page.locator('table img').count() }

  for (const [w, h] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    const linha = { tela: `${w}x${h}` }
    await abrir('/admin/producao')
    linha.lista = contar()
    if (w < 800) {
      await page.getByRole('link', { name: /LAY-3\b/ }).click()
      await esperar()
      linha.fichaAberta = contar()
    }
    await page.getByRole('img', { name: 'Arte final enviada pelo cliente' }).waitFor()
    await page.screenshot({ path: `${out}ficha-producao-${w}.png`, fullPage: true })
    await page.getByRole('button', { name: 'Na caneca' }).click()
    await esperar()
    linha.aposAlternarVisao = contar()
    for (let i = 0; i < 2; i++) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Arte em alta (PNG)' }).click()
      linha[`download${i + 1}`] = (await download).suggestedFilename()
      await page.waitForTimeout(400)
    }
    linha.aposDoisDownloads = { ...contar(), hd: chamadas.filter((c) => c.startsWith('hd-')).length }
    res.fila.push(linha)

    await abrir('/admin/pedidos')
    const p = { tela: `${w}x${h}`, lista: contar() }
    await abrir('/admin/pedidos?pedido=p1')
    await page.getByRole('img', { name: 'Arte de Caneca' }).waitFor()
    p.ficha = contar()
    await page.screenshot({ path: `${out}ficha-pedido-${w}.png`, fullPage: true })
    res.pedidos.push(p)
  }
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  return res
}
