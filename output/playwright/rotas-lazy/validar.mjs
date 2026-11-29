// Rotas da loja carregadas sob demanda. API simulada: nada chega ao backend nem ao banco.
// Uso: PLAYWRIGHT_DIR=<pasta do pacote playwright> node validar.mjs
//   BASE=<url>   app a validar (padrão http://localhost:5173)
//   ANTES=<url>  opcional: build anterior, para comparar estilos, rolagem e downloads
//   ETAPAS=1,2,3,4  opcional: rotas, percurso, rolagem, estilos (padrão: todas)
// Com builds: npx vite preview --outDir <pasta> --port <porta> --strictPort
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
const ANTES = process.env.ANTES
const ETAPAS = (process.env.ETAPAS || '1,2,3,4').split(',')
const etapa = (n) => ETAPAS.includes(String(n))
const aqui = fileURLToPath(new URL('.', import.meta.url))
const browser = await chromium.launch({ channel: 'msedge' })
const res = { base: BASE, ok: [], falhas: [], console: [], estilos: [], rolagem: {}, downloads: {} }

const conferir = (nome, condicao, extra = '') => (condicao ? res.ok : res.falhas).push(`${nome}${extra ? ` (${extra})` : ''}`)

const arte =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" fill="#e0f2fa"/></svg>')
const agora = new Date().toISOString()
const areas = [{ cidade: 'Cabedelo', bairro: 'Centro', valor: '5.00' }, { cidade: 'João Pessoa', bairro: 'Manaíra', valor: '10.00' }]
const pedido = {
  id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'ENTREGA', createdAt: agora, notes: null, addressCity: 'Cabedelo', addressState: 'PB',
  customer: { id: 'c', name: 'Ana Souza', email: 'ana@example.com', whatsapp: '(83) 99999-0000' },
  items: [{ id: 'item-0001', productName: 'Caneca branca de porcelana', variantName: 'Branca', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', previewUrl: arte, customization: { mode: 'EDITOR_2D', text: 'Layne', notes: 'sem pressa', positioningNotes: null, designJson: {}, files: [{ id: 'a2', type: 'PREVIEW', mimeType: 'image/jpeg', sizeBytes: 20000, width: null, height: null }] } }],
  payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }], statusHistory: [{ id: 'h', fromStatus: null, toStatus: 'RECEBIDO', changedBy: null, createdAt: agora }],
}
const visao = {
  indicadores: [{ id: 'f', rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' }],
  vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
  status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 2 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
  fila: [{ id: 'p1', numero: '#LAY-12', cliente: 'Ana Souza', produto: 'Caneca branca', quantidade: 1, entrega: 'ENTREGA', status: 'RECEBIDO', prazo: '2020-01-01', previewId: 'a2' }],
  alertas: [], maisVendidos: [],
}
const carrinhoInicial = [{ id: 'i1', produtoId: 'caneca-branca', corId: 'branco', unidades: 2, adicionadoEm: 1, personalizacao: null }]

async function abrir(base, { largura = 1440, logado = true, atraso = 0, nome = '', registrar = true } = {}) {
  const contexto = await browser.newContext({ viewport: { width: largura, height: largura < 800 ? 844 : 900 }, reducedMotion: 'reduce' })
  await contexto.addInitScript((itens) => {
    if (!sessionStorage.getItem('semente')) {
      localStorage.setItem('layne:carrinho:v1', JSON.stringify(itens))
      sessionStorage.setItem('semente', '1')
    }
  }, carrinhoInicial)
  const page = await contexto.newPage()
  const estado = { nome, arquivos: [] }
  if (registrar) {
    page.on('pageerror', (e) => res.console.push(`${estado.nome}: ${e.message}`))
    page.on('console', (m) => {
      // 401/404 provocados pelo próprio roteiro aparecem como "Failed to load resource".
      if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text()))
        res.console.push(`${estado.nome} [${m.type()}]: ${m.text().slice(0, 250)}`)
    })
  }
  page.on('response', async (r) => {
    if (!/\/assets\/.*\.(js|css)$/.test(r.url())) return
    estado.arquivos.push(r.url().split('/').pop())
  })
  await page.route((url) => url.pathname.startsWith('/api/'), (r) => {
    const u = new URL(r.request().url()).pathname + new URL(r.request().url()).search
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('area-entrega')) return json(areas)
    if (u.includes('auth/me')) return logado ? json({ usuario: { email: 'teste@example.com' } }) : json({}, 401)
    if (u.includes('tracking')) return json(pedido)
    if (u.includes('art-files')) return json({ url: arte })
    if (u.includes('visao-geral')) return json(visao)
    if (u.includes('contadores-menu')) return json({ producao: 2, estoque: 0 })
    if (u.includes('fila-producao')) return json(visao.fila)
    if (/orders\/p1/.test(u)) return json(pedido)
    if (/\/orders\?/.test(u)) return json({ data: [pedido], meta: { total: 1 } })
    return json({ message: 'simulado' }, 404)
  })
  if (atraso) {
    // Segura os pedaços sob demanda (build) ou os módulos das páginas (dev).
    await page.route(/\/(assets\/\w+Page-[\w-]+\.js|src\/pages\/.*\.tsx)/, async (r) => {
      await new Promise((ok) => setTimeout(ok, atraso))
      await r.continue()
    })
  }
  return { page, contexto, estado }
}

const assentar = async (page) => {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.locator('h1').first().waitFor({ state: 'attached', timeout: 15000 })
  await page.waitForTimeout(500)
}

/* ---------- 1. Carga direta de cada rota, com o carregamento visível ---------- */
const naoEncontrada = /Página não encontrada/
const rotas = [
  ['/', /Do seu jeito/, '/catalogo'],
  ['/catalogo', /Do seu jeito/],
  ['/catalogo?categoria=canecas', /Do seu jeito/],
  ['/produto/caneca-branca', /./],
  ['/produto/caneca-branca?modo=livre', /./],
  // Item pronto: oculto enquanto a loja mostra só personalizáveis (SOMENTE_PERSONALIZAVEIS).
  ['/produto/carregador-turbo-20w', naoEncontrada],
  ['/produto/nao-existe', naoEncontrada],
  ['/carrinho', /./],
  ['/pedido/abc', /./],
  ['/nao-existe', naoEncontrada],
  ['/propostas', naoEncontrada],
  ...[1, 2, 3, 4, 5].map((n) => [`/catalogo/v${n}`, naoEncontrada]),
  ['/admin/login', /./, null, false],
  ['/admin', /./],
  ['/admin/pedidos', /./],
  ['/admin/producao', /./],
  ['/admin/estoque', /./],
]
for (const largura of etapa(1) ? [390, 1440] : []) {
  for (const [rota, titulo, destino, logado = true] of rotas) {
    const nome = `direta ${rota} @${largura}`
    console.error(`${nome} | falhas até aqui: ${res.falhas.length}`)
    const { page, contexto, estado } = await abrir(BASE, { largura, logado, atraso: 900, nome })
    try {
      await page.goto(BASE + rota, { waitUntil: 'commit' })
      const viuCarregando = await page.getByRole('status').filter({ hasText: 'Carregando' }).first()
        .waitFor({ timeout: 8000 }).then(() => true, () => false)
      conferir(`${nome}: carregamento visível`, viuCarregando)
      if (rota === '/catalogo' && viuCarregando) await page.screenshot({ path: `${aqui}carregando-${largura}.png` })
      await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'attached', timeout: 20000 })
      await assentar(page)
      const h1 = (await page.locator('h1').first().innerText()).trim()
      conferir(`${nome}: título`, titulo.test(h1), h1)
      if (destino) conferir(`${nome}: redireciona`, new URL(page.url()).pathname === destino, page.url())
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      conferir(`${nome}: sem rolagem horizontal`, sobra <= 0, `${sobra}px`)
      if (['/propostas', '/catalogo/v1', '/produto/caneca-branca', '/carrinho'].includes(rota))
        await page.screenshot({ path: `${aqui}${rota.replace(/\W+/g, '-').replace(/^-/, '')}-${largura}.png` })
    } catch (e) {
      conferir(nome, false, e.message.split('\n')[0])
    }
    if (largura === 1440) res.downloads[rota] = estado.arquivos
    await contexto.close()
  }
}

/* ---------- 2. Percurso do cliente sem recarregar: carrinho preservado e "/" no histórico ---------- */
for (const largura of etapa(2) ? [390, 1440] : []) {
  const nome = `percurso @${largura}`
  const { page, contexto } = await abrir(BASE, { largura, nome })
  try {
    await page.goto(BASE + '/')
    await assentar(page)
    await page.evaluate(() => { window.__mesmaPagina = true })
    const sacola = () => page.getByRole('button', { name: /^Carrinho, \d+/ }).first().getAttribute('aria-label')
    conferir(`${nome}: sacola inicial`, /2 ite/.test(await sacola()), await sacola())
    await page.locator('#produtos').getByRole('button', { name: /^Personalizar/ }).filter({ visible: true }).first().click()
    await page.waitForURL(/\/produto\//)
    // O Adicionar do modo fácil só aparece no último passo; no livre ele está sempre no painel.
    await page.locator('label:has(input[value="livre"])').click()
    await page.getByRole('button', { name: /^Adicionar ·/ }).click()
    await page.waitForFunction(() => /Carrinho, 3/.test(document.querySelector('button[aria-label^="Carrinho,"]')?.getAttribute('aria-label') ?? ''))
    await page.getByRole('button', { name: 'Ver sacola' }).click()
    await page.waitForURL(/\/carrinho/)
    await assentar(page)
    const linhas = await page.evaluate(() => JSON.parse(localStorage.getItem('layne:carrinho:v1')).reduce((s, i) => s + i.unidades, 0))
    conferir(`${nome}: item chegou à sacola`, linhas === 3, `${linhas} unidades`)
    await page.screenshot({ path: `${aqui}percurso-carrinho-${largura}.png` })
    await page.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first().click()
    await page.locator('input[value="ENTREGA"]').check({ timeout: 10000 })
    await page.locator('select[data-campo="cidade"]').selectOption('João Pessoa')
    await page.locator('select[data-campo="bairro"]').selectOption('Manaíra')
    conferir(`${nome}: checkout e frete`, true)
    await page.goBack()
    await page.waitForTimeout(800)
    for (let i = 0; i < 4 && !/\/catalogo/.test(page.url()); i++) { await page.goBack(); await page.waitForTimeout(800) }
    conferir(`${nome}: voltar chega ao catálogo`, new URL(page.url()).pathname === '/catalogo', page.url())
    conferir(`${nome}: sacola mantida no catálogo`, /3 ite/.test(await sacola()), await sacola())
    conferir(`${nome}: nenhuma recarga no percurso`, await page.evaluate(() => window.__mesmaPagina === true))
  } catch (e) {
    conferir(nome, false, e.message.split('\n')[0])
  }
  await contexto.close()
}

/* ---------- 3. Rolagem: voltar do produto e recarregar a página ---------- */
async function rolagem(base, largura, registrar) {
  const { page, contexto } = await abrir(base, { largura, nome: `rolagem @${largura}`, registrar })
  await page.goto(base + '/catalogo')
  await assentar(page)
  const botao = page.locator('#produtos').getByRole('button', { name: /^Personalizar/ }).filter({ visible: true }).nth(6)
  await botao.scrollIntoViewIfNeeded()
  await page.waitForTimeout(500)
  const antes = await page.evaluate(() => Math.round(scrollY))
  await botao.click()
  await page.waitForURL(/\/produto\//)
  await assentar(page)
  const noProduto = await page.evaluate(() => Math.round(scrollY))
  await page.goBack()
  await page.waitForURL(/\/catalogo/)
  await page.waitForTimeout(1200)
  const voltou = await page.evaluate(() => Math.round(scrollY))
  await page.reload()
  await assentar(page)
  await page.waitForTimeout(800)
  const recarregou = await page.evaluate(() => Math.round(scrollY))
  await contexto.close()
  return { antes, noProduto, voltou, recarregou }
}
for (const largura of etapa(3) ? [390, 1440] : []) {
  console.error(`rolagem @${largura}`)
  try {
    const r = await rolagem(BASE, largura, true)
    res.rolagem[`depois @${largura}`] = r
    conferir(`rolagem @${largura}: produto abre no topo`, r.noProduto === 0, `${r.noProduto}`)
    conferir(`rolagem @${largura}: voltar restaura`, r.antes > 0 && Math.abs(r.voltou - r.antes) <= 4, `${r.antes} -> ${r.voltou}`)
    conferir(`rolagem @${largura}: recarregar restaura`, Math.abs(r.recarregou - r.antes) <= 4, `${r.antes} -> ${r.recarregou}`)
    if (ANTES) res.rolagem[`antes @${largura}`] = await rolagem(ANTES, largura, false)
  } catch (e) {
    conferir(`rolagem @${largura}`, false, e.message.split('\n')[0])
  }
}

/* ---------- 4. Estilos iguais ao build anterior (a divisão do CSS muda a ordem das folhas) ---------- */
async function estilos(base, largura) {
  const { page, contexto } = await abrir(base, { largura, nome: `estilos @${largura}`, registrar: false })
  const fotos = {}
  const medir = async (nome) => {
    console.error(`estilos ${base.slice(-4)} @${largura} ${nome}`)
    await assentar(page)
    await page.mouse.move(0, 0)
    await page.waitForTimeout(900)
    fotos[nome] = await page.evaluate(() => {
      const props = ['display', 'position', 'width', 'height', 'margin', 'padding', 'color', 'background-color', 'border', 'border-radius', 'font-family', 'font-size', 'font-weight', 'line-height', 'gap', 'grid-template-columns', 'flex-direction', 'justify-content', 'align-items', 'text-align', 'z-index', 'box-shadow']
      return [...document.querySelectorAll('#root *:not([aria-live] *)')].map((el) => {
        const s = getComputedStyle(el)
        // O nome da classe de CSS Module tem hash; a posição na árvore identifica o elemento.
        return { el: `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).slice(0, 40)}`, v: Object.fromEntries(props.map((p) => [p, s.getPropertyValue(p)])) }
      })
    })
  }
  const irPara = async (caminho) => {
    // Navegação dentro do app: as folhas de estilo se acumulam, como para o cliente.
    await page.evaluate((c) => { history.pushState({}, '', c); dispatchEvent(new PopStateEvent('popstate', { state: {} })) }, caminho)
    await page.waitForTimeout(700)
  }
  for (const rota of ['/catalogo', '/produto/caneca-branca', '/produto/caneca-branca?modo=livre', '/produto/carregador-turbo-20w', '/carrinho', '/pedido/abc', '/nao-existe', '/admin', '/admin/pedidos', '/admin/producao']) {
    await page.goto(base + rota)
    await medir(`direta ${rota}`)
  }
  await page.goto(base + '/catalogo')
  await assentar(page)
  for (const rota of ['/produto/caneca-branca', '/carrinho', '/pedido/abc', '/produto/carregador-turbo-20w', '/nao-existe', '/catalogo', '/produto/caneca-branca?modo=livre', '/carrinho', '/catalogo']) {
    await irPara(rota)
    await medir(`navegando ${rota} #${Object.keys(fotos).length}`)
  }
  await contexto.close()
  return fotos
}
if (ANTES && etapa(4)) {
  for (const largura of [390, 1440]) {
    try {
      const a = await estilos(ANTES, largura)
      const d = await estilos(BASE, largura)
      for (const tela of Object.keys(a)) {
        const difs = []
        if (a[tela].length !== d[tela]?.length) difs.push(`elementos ${a[tela].length} x ${d[tela]?.length}`)
        else
          a[tela].forEach((x, i) => {
            for (const [p, v] of Object.entries(x.v)) if (d[tela][i].v[p] !== v) difs.push(`${d[tela][i].el} ${p}: ${v} -> ${d[tela][i].v[p]}`)
          })
        res.estilos.push({ tela: `${tela} @${largura}`, elementos: a[tela].length, diferencas: difs.length, exemplos: difs.slice(0, 6) })
      }
    } catch (e) {
      conferir(`estilos @${largura}`, false, e.message.split('\n')[0])
    }
  }
  for (const rota of ['/catalogo', '/produto/caneca-branca', '/carrinho', '/pedido/abc', '/admin', '/admin/login']) {
    const { page, contexto, estado } = await abrir(ANTES, { logado: rota !== '/admin/login', registrar: false })
    await page.goto(ANTES + rota)
    await assentar(page)
    res.downloads[`antes ${rota}`] = estado.arquivos
    await contexto.close()
  }
}

await browser.close()
writeFileSync(`${aqui}${process.env.SAIDA || 'resultado.json'}`, JSON.stringify(res, null, 2))
console.log(JSON.stringify({ ok: res.ok.length, falhas: res.falhas, console: [...new Set(res.console)].slice(0, 40), rolagem: res.rolagem, estilos: res.estilos.filter((e) => e.diferencas), telasComparadas: res.estilos.length }, null, 1))
