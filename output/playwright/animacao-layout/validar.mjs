// Mede o custo das leituras de estilo do framer-motion na Visão geral do admin e confere se o
// movimento continua igual. API simulada: nada chega ao backend nem ao banco.
//
// Uso (a partir de frontend/):
//   npx vite build --outDir <tmp>/antes  --minify false     (antes da mudança)
//   npx vite build --outDir <tmp>/depois --minify false     (depois)
//   (ou build.mjs desta pasta, que gera as duas do mesmo código: node ../output/playwright/animacao-layout/build.mjs <tmp>)
//   PLAYWRIGHT_DIR=<pacote playwright> node ../output/playwright/animacao-layout/validar.mjs <tmp> [execuções]
//
// Sem minificar para os nomes (readKeyframes etc.) aparecerem nas pilhas de chamada.
import { createRequire } from 'node:module'
import { readFile, writeFile } from 'node:fs/promises'
import { existsSync, statSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const raiz = process.argv[2]
const EXECUCOES = Number(process.argv[3] || 7)
const saida = dirname(fileURLToPath(import.meta.url))
const base = 'http://layne.test'
const TIPOS = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' }

const nomes = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Davi Rocha', 'Elisa Melo', 'Fábio Nunes', 'Gina Alves', 'Hugo Reis']
const fila = nomes.map((cliente, i) => ({ id: `p${i}`, numero: `#LAY-${20 + i}`, cliente, produto: 'Caneca branca de porcelana', quantidade: 1 + (i % 3), entrega: i % 2 ? 'ENTREGA' : 'RETIRADA', status: ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO'][i % 3], prazo: '2026-12-20', previewId: null }))
const visao = {
  indicadores: ['Faturamento', 'Pedidos em aberto', 'Ticket médio', 'Itens'].map((rotulo, i) => ({ id: `k${i}`, rotulo, valor: 4590 + i, formato: i % 2 ? 'numero' : 'moeda', apoio: '1 pagamento', icone: i % 2 ? 'pedidos' : 'dinheiro', tom: i % 2 ? 'azul' : 'rosa' })),
  vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: Array.from({ length: 28 }, (_, i) => ({ rotuloEixo: String(i + 1), rotuloDica: `Dia ${i + 1}`, valorCentavos: (i * 977) % 9000, pedidos: i % 4 })) },
  // PRONTO zerado de propósito: é a fatia invisível (opacidade 0).
  status: [{ status: 'RECEBIDO', quantidade: 4 }, { status: 'EM_PRODUCAO', quantidade: 2 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 3 }],
  fila,
  maisVendidos: Array.from({ length: 5 }, (_, i) => ({ id: `m${i}`, produtoId: `m${i}`, nome: `Produto ${i + 1}`, quantidade: 9 - i, totalCentavos: 9000 - i * 700, valorCentavos: 9000 - i * 700, imagemUrl: null })),
  alertas: [{ id: 'atraso', titulo: 'Pedidos atrasados', apoio: 'Produzir hoje', quantidade: 1, href: '/admin/producao', icone: 'pedidos', tom: 'rosa' }],
}

async function abrir(browser, dist, { largura = 1440, reduzir = false, atraso = 400 } = {}) {
  const contexto = await browser.newContext({ viewport: { width: largura, height: 900 }, reducedMotion: reduzir ? 'reduce' : 'no-preference' })
  const page = await contexto.newPage()
  const erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.route('**/*', async (rota) => {
    const url = new URL(rota.request().url())
    if (url.pathname.startsWith('/api/')) {
      const headers = { 'access-control-allow-origin': base, 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'Content-Type' }
      const json = (corpo, status = 200) => rota.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(corpo) })
      if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers })
      const u = url.pathname + url.search
      if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
      // A tela pede as partes do painel em lote (GET /dashboard/lote).
      if (u.includes('dashboard/lote')) {
        await new Promise((r) => setTimeout(r, atraso))
        return json({ visaoGeral: visao, contadoresMenu: { producao: 2, estoque: 0 }, vendasRecentes: [], filaProducao: fila })
      }
      return json({ message: 'simulado' }, 404)
    }
    if (url.origin !== base) return rota.abort()
    let arquivo = join(dist, decodeURIComponent(url.pathname))
    if (!existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(dist, 'index.html')
    return rota.fulfill({ status: 200, contentType: TIPOS[extname(arquivo)] || 'application/octet-stream', body: await readFile(arquivo) })
  })
  return { contexto, page, erros }
}

const comPrazo = (promessa, ms) => {
  let relogio
  return Promise.race([promessa, new Promise((_, falhar) => (relogio = setTimeout(() => falhar(new Error('passou do prazo')), ms)))]).finally(() => clearTimeout(relogio))
}
const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0
const arred = (n) => Math.round(n * 100) / 100

/**
 * Envolve getComputedStyle: quando quem chama é o framer-motion, anota o elemento e marca no trace o
 * começo e o fim da primeira leitura (é nela que o Chrome recalcula estilo e layout pendentes).
 */
async function vigiarLeituras(page) {
  await page.addInitScript(() => {
    window.__leituras = []
    const original = window.getComputedStyle
    window.getComputedStyle = function (el, pseudo) {
      const pilha = new Error().stack || ''
      const estilo = original.call(window, el, pseudo)
      if (/readValueFromInstance|readTransformValue|measureInitialState|measureEndState/.test(pilha)) {
        window.__leituras.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ')[0].replace(/_[\w-]{4,}(_\d+)?$/, '')}`)
        console.timeStamp('fm-ini')
        void (el instanceof SVGElement ? estilo.opacity : estilo.transform)
        console.timeStamp('fm-fim')
      }
      return estilo
    }
  })
}

/** Quais elementos o framer-motion leu com getComputedStyle. */
async function leituras(browser, dist, opcoes) {
  const { contexto, page, erros } = await abrir(browser, dist, opcoes)
  await vigiarLeituras(page)
  await page.goto(base + '/admin')
  await page.locator('article h2', { hasText: 'Pedidos por status' }).waitFor()
  await page.waitForTimeout(1800)
  const lista = await page.evaluate(() => window.__leituras)
  await contexto.close()
  const contagem = {}
  for (const l of lista) contagem[l] = (contagem[l] || 0) + 1
  return { total: lista.length, porElemento: contagem, erros }
}

async function rastrear(browser, dist) {
  const { contexto, page, erros } = await abrir(browser, dist)
  await vigiarLeituras(page)
  const cdp = await contexto.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] })
  await page.goto(base + '/admin')
  await page.locator('article h2', { hasText: 'Pedidos por status' }).waitFor()
  await page.waitForTimeout(2500)
  const eventos = JSON.parse((await browser.stopTracing()).toString()).traceEvents
  await contexto.close()
  const r = { leiturasFramer: 0, layoutsForcados: 0, msLayoutForcado: 0, estilosForcados: 0, msEstiloForcado: 0, layouts: 0, msLayout: 0, estilos: 0, msEstilo: 0, detalhes: [], erros }
  const marcas = eventos.filter((e) => e.name === 'TimeStamp' && /^fm-/.test(e.args?.data?.message || '')).sort((a, b) => a.ts - b.ts)
  const janelas = []
  for (let i = 0; i + 1 < marcas.length; i += 2) janelas.push([marcas[i].ts, marcas[i + 1].ts])
  r.leiturasFramer = janelas.length
  const abertos = new Map()
  const registrar = (nome, args, ts, dur) => {
    if (nome !== 'Layout' && nome !== 'UpdateLayoutTree') return
    const ms = dur / 1000
    if (nome === 'Layout') (r.layouts++, (r.msLayout += ms))
    else (r.estilos++, (r.msEstilo += ms))
    const forcado = janelas.some(([ini, fim]) => ts >= ini && ts <= fim)
    if (forcado) {
      if (nome === 'Layout') (r.layoutsForcados++, (r.msLayoutForcado += ms))
      else (r.estilosForcados++, (r.msEstiloForcado += ms))
    }
    if (forcado || args.beginData?.totalObjects > 300 || args.elementCount > 100)
      r.detalhes.push({ evento: nome, forcadoPeloFramer: forcado, ms: arred(ms), sujos: args.beginData?.dirtyObjects, total: args.beginData?.totalObjects, elementos: args.elementCount })
  }
  for (const e of eventos.sort((a, b) => a.ts - b.ts)) {
    const chave = `${e.pid}:${e.tid}:${e.name}`
    if (e.ph === 'X') registrar(e.name, e.args || {}, e.ts, e.dur || 0)
    else if (e.ph === 'B') abertos.set(chave, e)
    else if (e.ph === 'E' && abertos.has(chave)) {
      const b = abertos.get(chave)
      abertos.delete(chave)
      registrar(e.name, { ...b.args, ...e.args }, b.ts, e.ts - b.ts)
    }
  }
  return r
}

/** Relógio falso: avança em passos fixos e anota o estado de cada coisa animada. */
async function filme(browser, dist, rotulo, opcoes = {}) {
  const { contexto, page, erros } = await abrir(browser, dist, { ...opcoes, atraso: 0 })
  await page.clock.install({ time: new Date('2026-11-28T12:00:00') })
  await page.clock.pauseAt(new Date('2026-11-28T12:00:01'))
  await page.goto(base + '/admin')
  const titulo = page.locator('article h2', { hasText: 'Pedidos por status' })
  for (let i = 0; i < 200 && !(await titulo.count()); i++) {
    await page.waitForTimeout(25)
    // Antes de o painel existir, o relógio só anda se algo depender de timer.
    if (i > 40) await page.clock.runFor(16)
  }
  await titulo.waitFor()
  await page.evaluate(() => document.fonts.ready)
  const estado = () =>
    page.evaluate(() => {
      const circulos = [...document.querySelectorAll('circle[class*="fatia"]')].map((c) => {
        const s = getComputedStyle(c)
        const opacidade = Number(s.opacity)
        const traco = s.strokeDasharray
        // Fatia sem traço não aparece, qualquer que seja a opacidade.
        return parseFloat(traco) === 0 ? 'invisível' : `${traco} | ${s.strokeDashoffset} | ${opacidade}`
      })
      const sino = document.querySelector('button[aria-label^="Notificações"]')
      return { circulos, sino: [...sino.querySelectorAll(':scope > span')].map((s) => `${s.style.transform} ${s.style.opacity}`.trim()) }
    })
  const quadros = []
  let decorrido = 0
  const passo = async (nome, ms, foto) => {
    if (ms) await page.clock.runFor(ms)
    await page.waitForTimeout(120)
    decorrido += ms
    const q = { nome, ms: decorrido, ...(await estado()) }
    if (foto) {
      const anel = page.locator('article').filter({ has: page.locator('h2', { hasText: 'Pedidos por status' }) })
      q.fotoRosca = (await anel.screenshot()).toString('base64')
      q.fotoSino = (await page.locator('button[aria-label^="Notificações"]').screenshot()).toString('base64')
      if (['t96', 't1200'].includes(nome)) await page.screenshot({ path: join(saida, `${rotulo}-${nome}.png`) })
    }
    quadros.push(q)
  }
  for (const [nome, ms] of [['t0', 0], ['t48', 48], ['t96', 48], ['t192', 96], ['t320', 128], ['t480', 160], ['t800', 320], ['t1200', 400]]) await passo(nome, ms, true)
  const legenda = page.getByRole('button', { name: /Recebido/i }).filter({ hasText: /Recebido/i }).last()
  await legenda.click()
  await page.mouse.move(0, 0)
  await legenda.evaluate((b) => b.blur())
  for (const [nome, ms] of [['ocultar+96', 96], ['ocultar+240', 144], ['ocultar+900', 660]]) await passo(nome, ms, false)
  await legenda.click()
  await page.mouse.move(0, 0)
  await legenda.evaluate((b) => b.blur())
  for (const [nome, ms] of [['mostrar+96', 96], ['mostrar+240', 144], ['mostrar+900', 660]]) await passo(nome, ms, false)
  await contexto.close()
  return { quadros, erros }
}

const browser = await chromium.launch({ channel: 'msedge' })
const resultado = {}
const filmes = {}
const VERSOES = (process.env.VERSOES || 'antes,depois').split(',')
const execucoesPor = Object.fromEntries(VERSOES.map((v) => [v, []]))
// Intercaladas, para variação da máquina pesar igual nas duas versões.
for (let i = 0; i < EXECUCOES; i++) {
  for (const versao of VERSOES) {
    // Um navegador por execução, para um trace não interferir no seguinte.
    const isolado = await chromium.launch({ channel: 'msedge' })
    try {
      execucoesPor[versao].push(await comPrazo(rastrear(isolado, join(raiz, versao)), 60_000))
      console.error(versao, i, 'ok')
    } catch (e) {
      console.error(versao, i, e.message.slice(0, 120))
    }
    await comPrazo(isolado.close(), 10_000).catch(() => {})
  }
}
for (const versao of VERSOES) {
  const dist = join(raiz, versao)
  const execucoes = execucoesPor[versao]
  const med = Object.fromEntries(['leiturasFramer', 'layoutsForcados', 'msLayoutForcado', 'estilosForcados', 'msEstiloForcado', 'layouts', 'msLayout', 'estilos', 'msEstilo'].map((k) => [k, arred(mediana(execucoes.map((e) => e[k])))]))
  resultado[versao] = {
    medianas: med,
    execucoes: execucoes.length,
    exemploDetalhes: execucoes[0].detalhes,
    layoutForcadoPorExecucao: execucoes.map((e) => arred(e.msLayoutForcado)),
    leituras: await leituras(browser, dist),
    leiturasReduzido: await leituras(browser, dist, { reduzir: true }),
    leiturasCelular: await leituras(browser, dist, { largura: 390 }),
    errosTrace: [...new Set(execucoes.flatMap((e) => e.erros))],
  }
  filmes[versao] = { normal: await filme(browser, dist, versao), reduzido: await filme(browser, dist, `${versao}-reduzido`, { reduzir: true }) }
}
resultado.filme = {}
for (const modo of VERSOES.length === 2 ? ['normal', 'reduzido'] : []) {
  const a = filmes.antes[modo]
  const d = filmes.depois[modo]
  resultado.filme[modo] = {
    erros: [...a.erros, ...d.erros],
    quadros: a.quadros.map((q, i) => {
      const o = d.quadros[i]
      const igual = (k) => JSON.stringify(q[k]) === JSON.stringify(o[k])
      return { nome: q.nome, circulos: igual('circulos'), sino: igual('sino'), ...(q.fotoRosca ? { pixelsRosca: igual('fotoRosca'), pixelsSino: igual('fotoSino') } : {}), antes: { circulos: q.circulos, sino: q.sino }, ...(igual('circulos') && igual('sino') ? {} : { depois: { circulos: o.circulos, sino: o.sino } }) }
    }),
  }
}
await comPrazo(browser.close(), 10_000).catch(() => {})
await writeFile(join(saida, 'resultado.json'), JSON.stringify(resultado, null, 2))
const resumo = {
  antes: resultado.antes,
  depois: resultado.depois,
  ...(VERSOES.length === 2 ? {} : { filmeBruto: filmes[VERSOES[0]].normal.quadros.map((q) => ({ nome: q.nome, circulos: q.circulos, sino: q.sino })), errosFilme: filmes[VERSOES[0]].normal.erros }),
  filme: Object.fromEntries(Object.entries(resultado.filme).map(([m, f]) => [m, { erros: f.erros, quadros: f.quadros.map((q) => `${q.nome} circulos=${q.circulos} sino=${q.sino} pxRosca=${q.pixelsRosca ?? '-'} pxSino=${q.pixelsSino ?? '-'} | ${q.antes.sino.join(' / ')}`) }])),
}
console.log(JSON.stringify(resumo, null, 1))
// Um trace travado pode deixar o navegador pendurado; encerra de qualquer jeito.
process.exit(0)
