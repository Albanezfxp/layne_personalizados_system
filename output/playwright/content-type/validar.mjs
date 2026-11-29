// Confere o Content-Type de api() com a API simulada em OUTRA origem (CORS de verdade, no Edge).
// Nada chega ao backend nem ao banco. Não usa page.route: com interceptação a pré-consulta não é visível.
// Sobe um Vite próprio (porta e cache separados do dev server em uso).
// Uso: PLAYWRIGHT_DIR=<pasta do pacote playwright> node output/playwright/content-type/validar.mjs
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const frontend = fileURLToPath(new URL('../../../frontend/', import.meta.url))
const pastaVite = createRequire(join(frontend, 'package.json')).resolve('vite')
const vite = await import(pathToFileURL(pastaVite).href)

let recebidas = []
let origemFront = ''
const mock = createServer((req, res) => {
  let corpo = ''
  req.on('data', (parte) => (corpo += parte))
  req.on('end', () => {
    recebidas.push({ metodo: req.method, caminho: req.url, tipo: req.headers['content-type'], headers: req.headers, corpo })
    const cors = {
      'access-control-allow-origin': origemFront,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'Content-Type, Authorization, X-Teste',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
      'access-control-max-age': '0', // sem cache: toda pré-consulta aparece
    }
    if (req.method === 'OPTIONS' || req.url === '/api/auth/logout') return res.writeHead(204, cors).end()
    res.writeHead(200, { ...cors, 'content-type': 'application/json' })
    res.end(JSON.stringify({ usuario: { email: 'teste@example.com' } }))
  })
})
await new Promise((ok) => mock.listen(0, ok))
process.env.VITE_API_URL = `http://localhost:${mock.address().port}/api`

const cache = await mkdtemp(join(tmpdir(), 'vite-content-type-'))
const dev = await vite.createServer({
  root: frontend,
  configFile: join(frontend, 'vite.config.ts'),
  cacheDir: cache,
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { port: 5199, strictPort: false },
})

let browser
const resultados = []
try {
  await dev.listen()
  origemFront = `http://localhost:${dev.httpServer.address().port}`
  browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage()
  // Documento na origem do front sem montar o app (que faria chamadas próprias).
  await page.goto(`${origemFront}/src/lib/api.ts`)

  /** Roda no navegador; devolve o que o mock recebeu. */
  async function caso(nome, codigo, { metodo, tipo, preConsulta, confere }) {
    recebidas = []
    await page.evaluate(`(async () => {
      const { api } = await import('/src/lib/api.ts')
      const auth = await import('/src/features/auth/authService.ts')
      const URL_API = ${JSON.stringify(process.env.VITE_API_URL)}
      ${codigo}
    })()`)
    const reais = recebidas.filter((r) => r.metodo !== 'OPTIONS')
    const opcoes = recebidas.length - reais.length
    assert.equal(reais.length, 1, `${nome}: esperava 1 requisição`)
    const [r] = reais
    assert.equal(r.metodo, metodo, `${nome}: método`)
    if (tipo instanceof RegExp) assert.match(r.tipo ?? '', tipo, `${nome}: Content-Type`)
    else assert.equal(r.tipo, tipo, `${nome}: Content-Type`)
    assert.equal(opcoes, preConsulta ? 1 : 0, `${nome}: OPTIONS`)
    confere?.(r)
    resultados.push({ caso: nome, metodo, contentType: r.tipo ?? '(nenhum)', options: opcoes })
  }

  const JSON_ = 'application/json'
  // Controle: o comportamento antigo (header em todo GET) é detectado pelo mock.
  await caso('controle: GET com o header antigo', `await fetch(URL_API + '/x', { credentials: 'include', headers: { 'Content-Type': 'application/json' } })`,
    { metodo: 'GET', tipo: JSON_, preConsulta: true })

  await caso('GET', `await api('/dashboard/lote?incluir=visao-geral')`, { metodo: 'GET', preConsulta: false })
  await caso('GET /auth/me (authService.me)', `await auth.me()`, { metodo: 'GET', preConsulta: false })
  await caso('POST com JSON (authService.login)', `await auth.login('a@example.com', 'x')`,
    { metodo: 'POST', tipo: JSON_, preConsulta: true, confere: (r) => assert.equal(JSON.parse(r.corpo).email, 'a@example.com') })
  await caso('POST com corpo "{}"', `await api('/orders/1/notify-received', { method: 'POST', body: '{}' })`,
    { metodo: 'POST', tipo: JSON_, preConsulta: true })
  await caso('PATCH com JSON', `await api('/orders/1/status', { method: 'PATCH', body: JSON.stringify({ status: 'PRONTO' }) })`,
    { metodo: 'PATCH', tipo: JSON_, preConsulta: true })
  await caso('POST sem corpo (authService.logout)', `await auth.logout()`, { metodo: 'POST', preConsulta: false })
  await caso('PATCH sem corpo (mark-paid)', `await api('/payments/1/mark-paid', { method: 'PATCH' })`,
    { metodo: 'PATCH', preConsulta: true }) // PATCH sempre tem pré-consulta

  for (const [forma, expr] of [
    ['objeto', `{ 'X-Teste': 'sim' }`],
    ['array', `[['X-Teste', 'sim']]`],
    ['Headers', `new Headers({ 'X-Teste': 'sim' })`],
  ]) {
    await caso(`headers do chamador (${forma})`, `await api('/x', { method: 'POST', body: '{}', headers: ${expr} })`,
      { metodo: 'POST', tipo: JSON_, preConsulta: true, confere: (r) => assert.equal(r.headers['x-teste'], 'sim') })
    await caso(`headers do chamador no GET (${forma})`, `await api('/x', { headers: ${expr} })`,
      { metodo: 'GET', preConsulta: true, confere: (r) => assert.equal(r.headers['x-teste'], 'sim') })
  }
  for (const [forma, expr] of [
    ['objeto', `{ 'content-type': 'text/plain' }`],
    ['array', `[['Content-Type', 'text/plain']]`],
    ['Headers', `new Headers({ 'CONTENT-TYPE': 'text/plain' })`],
  ]) {
    await caso(`Content-Type do chamador prevalece (${forma})`, `await api('/x', { method: 'POST', body: 'oi', headers: ${expr} })`,
      { metodo: 'POST', tipo: 'text/plain', preConsulta: false })
  }

  await caso('FormData', `const f = new FormData(); f.append('a', '1'); await api('/x', { method: 'POST', body: f })`,
    { metodo: 'POST', tipo: /^multipart\/form-data; boundary=/, preConsulta: false })
  await caso('Blob com tipo', `await api('/x', { method: 'POST', body: new Blob(['x'], { type: 'image/png' }) })`,
    { metodo: 'POST', tipo: 'image/png', preConsulta: true })
  await caso('Blob sem tipo', `await api('/x', { method: 'POST', body: new Blob(['x']) })`, { metodo: 'POST', preConsulta: false })
  await caso('URLSearchParams', `await api('/x', { method: 'POST', body: new URLSearchParams({ a: '1' }) })`,
    { metodo: 'POST', tipo: /^application\/x-www-form-urlencoded/, preConsulta: false })

  console.table(resultados)
  await writeFile(new URL('resultado.json', import.meta.url), JSON.stringify(resultados, null, 2) + '\n')
  console.log(`OK: ${resultados.length} casos`)
} finally {
  await browser?.close()
  await dev.close()
  mock.close()
  await rm(cache, { recursive: true, force: true })
}
