// Validade guardada pelo cacheUrlMiniatura.ts (módulo real, servido pelo Vite), no Edge,
// com o relógio do navegador adiantado à mão. Sem API nem R2: /api e endereços externos bloqueados.
// Uso: PLAYWRIGHT_CORE=... node validar-validade.mjs   (front em http://localhost:5173)
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core')
const navegador = await chromium.launch({ channel: 'msedge' })
const page = await navegador.newPage()
await page.route('**/*', (r) => {
  const u = new URL(r.request().url())
  return u.hostname !== 'localhost' || u.pathname.startsWith('/api/') ? r.abort() : r.continue()
})
await page.goto(`${process.env.BASE ?? 'http://localhost:5173'}/catalogo`)

const casos = await page.evaluate(async () => {
  const { urlMiniatura, guardarUrlsDaFila } = await import('/src/features/admin/cacheUrlMiniatura.ts')
  const real = Date.now.bind(Date)
  let adianto = 0
  Date.now = () => real() + adianto
  const saida = []
  let n = 0
  /** Guarda uma URL, avança o relógio e diz se ainda foi reaproveitada. */
  async function caso(nome, guardar, segundos, esperaReaproveitar) {
    const id = `arte-${++n}`
    adianto = 0
    await guardar(id)
    await new Promise((ok) => setTimeout(ok))
    adianto = segundos * 1000
    let buscou = false
    await urlMiniatura(id, async () => ((buscou = true), { url: 'nova', validaPorSegundos: 600 }))
    saida.push({ nome, depoisDeSegundos: segundos, reaproveitou: !buscou, ok: !buscou === esperaReaproveitar })
  }
  const sobDemanda = (resposta) => (id) => urlMiniatura(id, async () => ({ url: 'u', ...resposta }))
  const doLote = (extra, desvioRelogioS = 0) => (id) =>
    guardarUrlsDaFila([{ previewId: id, previewUrl: 'u', previewExpiraEm: new Date(real() + (desvioRelogioS + (extra ?? 600)) * 1000).toISOString(), ...(extra !== undefined && { previewValidaPorSegundos: extra }) }])

  // A margem é de 30 s: vale até (validade - 30).
  await caso('sob demanda, 840 s', sobDemanda({ validaPorSegundos: 840 }), 805, true)
  await caso('sob demanda, 840 s', sobDemanda({ validaPorSegundos: 840 }), 815, false)
  await caso('sob demanda, 301 s', sobDemanda({ validaPorSegundos: 301 }), 280, false)
  await caso('sob demanda, sem segundos (backend antigo)', sobDemanda({}), 260, true)
  await caso('sob demanda, sem segundos (backend antigo)', sobDemanda({}), 280, false)
  await caso('sob demanda, teto de 15 min', sobDemanda({ validaPorSegundos: 99999 }), 880, false)
  await caso('lote, 700 s', doLote(700), 665, true)
  await caso('lote, 700 s', doLote(700), 675, false)
  await caso('lote, relógio 1 h atrasado, usa os segundos', doLote(400, 3600), 380, false)
  await caso('lote, relógio 1 h adiantado, usa os segundos', doLote(700, -3600), 600, true)
  await caso('lote antigo (só data), teto de 5 min', doLote(undefined, 3600), 260, true)
  await caso('lote antigo (só data), teto de 5 min', doLote(undefined, 3600), 280, false)

  // Erro não fica no cache.
  adianto = 0
  await urlMiniatura('erro', async () => Promise.reject(new Error('x'))).catch(() => undefined)
  const depois = await urlMiniatura('erro', async () => ({ url: 'ok' }))
  saida.push({ nome: 'erro não fica no cache', ok: depois === 'ok' })
  return saida
})
await navegador.close()
writeFileSync(path.join(aqui, 'resultado-validade.json'), JSON.stringify(casos, null, 2))
console.table(casos)
console.log(casos.every((c) => c.ok) ? 'TODOS OK' : 'FALHOU')
