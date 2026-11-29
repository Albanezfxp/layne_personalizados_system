// Renderizações e tempo da Visão geral, antes e depois. API simulada (dados.mjs), Edge, CPU 4x mais lenta.
// Uso: PLAYWRIGHT_DIR=<pacote playwright> ANTES=<url> DEPOIS=<url> node medir.mjs [dev|prod]
//   dev  (padrão): Vite em desenvolvimento (StrictMode). Conta renderizações por um gancho no lugar do
//        React DevTools e soma o `actualDuration` do Profiler do React.
//   prod: builds servidos por `vite preview`. Mede só o tempo de script (CDP, métrica ScriptDuration).
// REPETICOES=7 por padrão; antes e depois se alternam a cada repetição. Resultado: resultado-<modo>.json.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simularApi } from './dados.mjs'
import { gancho } from './gancho.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const modo = process.argv[2] || 'dev'
const REPETICOES = Number(process.env.REPETICOES || 7)
const CPU = Number(process.env.CPU || 4)
// MEMO é opcional: variante intermediária (só React.memo), para separar o ganho de cada mudança.
const alvos = Object.fromEntries(Object.entries({ antes: process.env.ANTES, memo: process.env.MEMO, depois: process.env.DEPOIS }).filter(([, v]) => v))
const aqui = fileURLToPath(new URL('.', import.meta.url))

const browser = await chromium.launch({ channel: 'msedge' })
const erros = []

async function rodada(base, rotulo) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  if (modo === 'dev') await contexto.addInitScript(gancho)
  const page = await contexto.newPage()
  page.on('pageerror', (e) => erros.push(`${rotulo}: ${e.message}`))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/Failed to load resource/.test(m.text()))
      erros.push(`${rotulo} [${m.type()}]: ${m.text().slice(0, 300)}`)
  })
  await simularApi(page)
  const cdp = await contexto.newCDPSession(page)
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU })
  const script = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'ScriptDuration').value * 1000

  const cenarios = {}
  const medir = async (nome, acao) => {
    if (modo === 'dev') await page.evaluate(() => window.__medida?.())
    const inicio = await script()
    await acao()
    const scriptMs = (await script()) - inicio
    cenarios[nome] = { scriptMs, ...(modo === 'dev' ? await page.evaluate(() => window.__medida()) : {}) }
  }
  const fila = page.getByRole('group', { name: 'Fila de produção' })
  const assentar = async () => {
    await fila.locator('tbody > tr').nth(13).waitFor({ timeout: 30000 })
    await page.waitForTimeout(2000)
  }
  const ir = (rota) => page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')) }, rota)

  await medir('abertura', async () => {
    await page.goto(`${base}/admin`)
    await assentar()
  })
  await medir('trocarPeriodo3x', async () => {
    for (const nome of ['Hoje', '7 dias']) {
      await page.getByRole('button', { name: nome, exact: true }).click()
      await page.waitForTimeout(900)
    }
    await page.getByRole('group', { name: 'Período' }).getByRole('button').nth(2).click()
    await page.waitForTimeout(900)
  })
  await medir('atualizacao30s3x', async () => {
    // O mesmo caminho do intervalo de 30 s: voltar a aba para a frente.
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
      await page.waitForTimeout(600)
    }
  })
  await medir('sairEVoltar', async () => {
    await ir('/admin/pedidos')
    await page.getByRole('heading', { level: 1, name: /Pedidos/ }).waitFor()
    await page.waitForTimeout(800)
    await ir('/admin')
    await assentar()
  })
  await contexto.close()
  return cenarios
}

const mediana = (v) => {
  const o = [...v].sort((a, b) => a - b)
  const m = Math.floor(o.length / 2)
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2
}
const arred = (v) => Math.round(v * 10) / 10

const brutas = Object.fromEntries(Object.keys(alvos).map((k) => [k, []]))
// Aquecimento: a primeira carga do servidor de desenvolvimento compila os módulos.
for (const [rotulo, base] of Object.entries(alvos)) await rodada(base, `aquecimento ${rotulo}`)
for (let i = 0; i < REPETICOES; i++) {
  // Gira a ordem a cada repetição, para a deriva da máquina não favorecer uma variante.
  const nomes = Object.keys(alvos)
  const ordem = nomes.map((_, j) => nomes[(i + j) % nomes.length])
  for (const rotulo of ordem) brutas[rotulo].push(await rodada(alvos[rotulo], rotulo))
  console.error(`repetição ${i + 1}/${REPETICOES}`)
}
await browser.close()

const resumo = {}
for (const [rotulo, rodadas] of Object.entries(brutas)) {
  if (!rodadas.length) continue
  resumo[rotulo] = {}
  for (const cenario of Object.keys(rodadas[0])) {
    const todas = rodadas.map((r) => r[cenario])
    const item = { scriptMs: arred(mediana(todas.map((r) => r.scriptMs))) }
    if (modo === 'dev') {
      item.commits = mediana(todas.map((r) => r.commits))
      item.reactMs = arred(mediana(todas.map((r) => r.totalMs)))
      item.componentes = {}
      for (const nome of new Set(todas.flatMap((r) => Object.keys(r.componentes)))) {
        const de = (campo) => mediana(todas.map((r) => r.componentes[nome]?.[campo] ?? 0))
        item.componentes[nome] = {
          montagens: de('montagens'),
          atualizacoes: de('atualizacoes'),
          ms: arred(de('ms')),
          motivos: todas[0].componentes[nome]?.motivos,
        }
      }
    }
    resumo[rotulo][cenario] = item
  }
}
const saida = { modo, repeticoes: REPETICOES, cpu: `${CPU}x`, resumo, brutas: Object.fromEntries(Object.entries(brutas).map(([k, v]) => [k, v.map((r) => Object.fromEntries(Object.entries(r).map(([c, x]) => [c, { scriptMs: arred(x.scriptMs), reactMs: x.totalMs === undefined ? undefined : arred(x.totalMs) }])))])), erros: [...new Set(erros)] }
writeFileSync(`${aqui}resultado-${modo}${process.env.SUFIXO || ''}.json`, JSON.stringify(saida, null, 2))
console.log(JSON.stringify({ erros: saida.erros }, null, 2))

const NOMES = ['VisaoGeralPage', 'FilaProducao', 'ProdutosMaisVendidos', 'Miniatura', 'MiniaturaProduto', 'ImagemProduto', 'FotoSimulada', 'ProdutoArte', 'Gradientes', 'Cilindro', 'ParteAssimetrica', 'Tubo', 'CorpoCaneca', 'Reflexo']
for (const [rotulo, cenarios] of Object.entries(resumo))
  for (const [cenario, x] of Object.entries(cenarios)) {
    console.log(`\n== ${rotulo} / ${cenario}: script ${x.scriptMs} ms${x.reactMs === undefined ? '' : `, React ${x.reactMs} ms, ${x.commits} commits`}`)
    for (const nome of NOMES) {
      const c = x.componentes?.[nome]
      if (c) console.log(`  ${nome}: montagens ${c.montagens}, atualizações ${c.atualizacoes}, ${c.ms} ms ${JSON.stringify(c.motivos ?? {})}`)
    }
  }
