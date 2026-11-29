// Curva da entrada da rosca em tempo real: milissegundos, desde a inserção das fatias,
// até a primeira fatia chegar a 10/50/90/99% do traço final; e a menor opacidade vista nela.
// Uso (a partir de frontend/): PLAYWRIGHT_DIR=... node ../output/playwright/animacao-layout/curva.mjs <tmp> [execuções]
import { readFileSync } from 'node:fs'
import { rm, writeFile } from 'node:fs/promises'

// Reaproveita a API simulada e o servidor de arquivos de validar.mjs.
const fonte = readFileSync(new URL('./validar.mjs', import.meta.url), 'utf8')
const preparo = fonte.slice(0, fonte.indexOf('/**\n * Envolve getComputedStyle'))
const temporario = new URL('./_curva.tmp.mjs', import.meta.url)
await writeFile(temporario, preparo + `
const N = Number(process.argv[3] || 6)
const browser = await chromium.launch({ channel: 'msedge' })
const tudo = { antes: [], depois: [] }
for (let i = 0; i < N; i++) {
  for (const v of ['antes', 'depois']) {
    const { contexto, page } = await abrir(browser, join(raiz, v))
    await page.addInitScript(() => {
      new MutationObserver((_, obs) => {
        const c = document.querySelector('circle[class*="fatia"]')
        if (!c) return
        obs.disconnect()
        const t0 = performance.now()
        const q = (window.__curva = [])
        const ler = () => {
          q.push([performance.now() - t0, parseFloat(c.getAttribute('stroke-dasharray') || c.style.strokeDasharray) || 0, Number(getComputedStyle(c).opacity)])
          if (performance.now() - t0 < 1000) requestAnimationFrame(ler)
          else window.__fim = true
        }
        requestAnimationFrame(ler)
      }).observe(document, { childList: true, subtree: true })
    })
    await page.goto(base + '/admin')
    await page.waitForFunction(() => window.__fim)
    const q = await page.evaluate(() => window.__curva)
    const final = q.at(-1)[1]
    tudo[v].push({ ...Object.fromEntries([0.1, 0.5, 0.9, 0.99].map((p) => ['p' + p * 100, q.find((x) => x[1] >= p * final)[0]])), opacidadeMinima: Math.min(...q.map((x) => x[2])), final })
    await contexto.close()
  }
}
await browser.close()
for (const v in tudo) console.log(v, JSON.stringify(Object.fromEntries(Object.keys(tudo[v][0]).map((k) => [k, Math.round(mediana(tudo[v].map((e) => e[k])) * 10) / 10]))))
`)
try {
  await import(temporario)
} finally {
  await rm(temporario, { force: true })
}
