// Prévia 3D girando (personalização): quantas vezes a silhueta (ProdutoArte) é redesenhada em 3 s.
// Uso: PLAYWRIGHT_DIR=<pacote playwright> ANTES=<url> DEPOIS=<url> node giro.mjs   (servidores de dev)
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simularApi } from './dados.mjs'
import { gancho } from './gancho.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const aqui = fileURLToPath(new URL('.', import.meta.url))
const browser = await chromium.launch({ channel: 'msedge' })
const res = []
for (const id of ['copo-termico', 'garrafa-termica-glitter']) {
  for (const [rotulo, base] of [['antes', process.env.ANTES], ['depois', process.env.DEPOIS]]) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await contexto.addInitScript(gancho)
    const page = await contexto.newPage()
    const erros = []
    page.on('pageerror', (e) => erros.push(e.message))
    await simularApi(page)
    await page.goto(`${base}/produto/${id}`)
    await page.getByRole('button', { name: '360°' }).waitFor({ timeout: 30000 })
    await page.waitForTimeout(3000)
    await page.getByRole('button', { name: '360°' }).click()
    await page.evaluate(() => window.__medida())
    await page.waitForTimeout(3000)
    const m = await page.evaluate(() => window.__medida())
    const de = (nome) => ({ atualizacoes: m.componentes[nome]?.atualizacoes ?? 0, ms: Math.round(m.componentes[nome]?.ms ?? 0) })
    res.push({ produto: id, rotulo, commits: m.commits, reactMs: Math.round(m.totalMs), Visualizador3D: de('Visualizador3D'), ProdutoArte: de('ProdutoArte'), erros })
    await contexto.close()
  }
}
await browser.close()
writeFileSync(`${aqui}resultado-giro.json`, JSON.stringify(res, null, 2))
for (const r of res) console.log(JSON.stringify(r))
