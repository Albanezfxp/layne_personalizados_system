// Cache e tamanho de exibição do preview, no Edge, SEM page.route (o roteamento do Playwright
// desliga o cache HTTP). Tudo é local e simulado:
//   - R2: servidor em 127.0.0.1 que devolve os previews gerados por medir-preview.mjs, aplica
//     response-cache-control, recusa URL vencida e anota cada download que chega nele;
//   - API: servidor em 127.0.0.1 que usa os services reais (Dashboard, ArtFiles, Orders e Storage)
//     com um Prisma falso em memória e credenciais falsas. Não abre banco nem o bucket real;
//   - front: build do Vite em pasta temporária, servido na porta 5199, apontando para essa API.
// "antes" = previews antigos e assinatura antiga (gerarUrlDownload); "depois" = o código novo.
// Variáveis opcionais: FASE=cache|exibicao, TELAS=390,820 (larguras), OUT_DIR (build temporário).
// Uso (na pasta backend): PLAYWRIGHT_CORE=... npx tsx --tsconfig tsconfig.json ../output/playwright/miniaturas-cache/validar-cache.mts
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createRequire } from 'node:module'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildS3Client } from '../../../backend/src/config/storage.config.js'
import { ArtFilesService } from '../../../backend/src/modules/art-files/art-files.service.js'
import { DashboardService } from '../../../backend/src/modules/dashboard/dashboard.service.js'
import { OrdersService } from '../../../backend/src/modules/orders/orders.service.js'
import { StorageService } from '../../../backend/src/modules/storage/storage.service.js'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const frontend = path.resolve(aqui, '../../../frontend')
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core')

const ARTES = [
  { chave: 'caneca-branca-foto', produto: 'Caneca branca de porcelana' },
  { chave: 'azulejo-10x30-foto', produto: 'Azulejo personalizado 10 × 30 cm' },
  { chave: 'azulejo-15x20-foto', produto: 'Azulejo personalizado 15 × 20 cm' },
  { chave: 'copo-termico-foto', produto: 'Copo térmico' },
  { chave: 'garrafa-termica-glitter-cor-texto', produto: 'Garrafa térmica com glitter' },
]
type Modo = 'antes' | 'depois'
let modo: Modo = 'depois'
let adianto = 0

function preview(i: number, m: Modo) {
  const pasta = path.join(aqui, `previews-${m}`)
  const nome = readdirSync(pasta).find((f) => f.replace(/\.\w+$/, '') === ARTES[i].chave)!
  return { bytes: readFileSync(path.join(pasta, nome)), ext: path.extname(nome).slice(1) }
}
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const caminho = (i: number, tipo: 'PREVIEW' | 'FINAL_HD') =>
  tipo === 'FINAL_HD' ? `artes/p${i + 1}/${uuid(100 + i)}.png` : `artes/p${i + 1}/${uuid(i)}.${preview(i, modo).ext}`

const ouvir = (tratar: (q: IncomingMessage, r: ServerResponse) => void) =>
  new Promise<{ url: string; fechar: () => void }>((ok) => {
    const s = createServer(tratar)
    s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${(s.address() as { port: number }).port}`, fechar: () => s.close() }))
  })

// ───────── R2 simulado ─────────
interface Hit { chave: string; query: string; status: number; cacheControl: string | null; bytes: number }
let hits: Hit[] = []
const r2 = await ouvir((req, res) => {
  const u = new URL(req.url!, 'http://r2')
  const chave = u.pathname.replace('/bucket-teste/', '')
  const m = chave.match(/^artes\/p(\d+)\//)
  const q = u.searchParams
  const d = q.get('X-Amz-Date')!.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, '$1-$2-$3T$4:$5:$6Z')
  const vencida = Date.now() > Date.parse(d) + Number(q.get('X-Amz-Expires')) * 1000
  const hd = chave.includes(uuid(100 + Number(m?.[1] ?? 1) - 1))
  const arquivo = preview(Number(m![1]) - 1, hd ? 'antes' : modo)
  const cacheControl = q.get('response-cache-control')
  const status = vencida ? 403 : 200
  hits.push({ chave, query: u.search, status, cacheControl, bytes: vencida ? 0 : arquivo.bytes.length })
  res.writeHead(status, {
    'content-type': `image/${arquivo.ext}`,
    'access-control-allow-origin': '*',
    etag: `"${chave.length}-${arquivo.bytes.length}"`,
    'last-modified': new Date(Date.now() - 3_600_000).toUTCString(),
    ...(cacheControl && { 'cache-control': cacheControl }),
  })
  res.end(vencida ? undefined : arquivo.bytes)
})

// ───────── API simulada com os services reais ─────────
const storage = new StorageService(
  buildS3Client({ R2_ENDPOINT: r2.url, R2_ACCESS_KEY_ID: 'chave-falsa', R2_SECRET_ACCESS_KEY: 'segredo-falso', R2_BUCKET: 'bucket-teste' }),
  'bucket-teste',
)
const assinarPreview = storage.gerarUrlPreview.bind(storage)
// No "antes" o preview era assinado como qualquer download.
storage.gerarUrlPreview = async (chave: string) =>
  modo === 'antes'
    ? ((await storage.gerarUrlDownload(chave)) as Awaited<ReturnType<typeof assinarPreview>>)
    : assinarPreview(chave, Date.now() + adianto)

const agora = new Date()
const itens = (i: number) => ({
  productName: ARTES[i].produto, variantName: 'Branco', quantity: 1, unitPrice: '39.90', totalPrice: '39.90',
  customization: { files: [{ id: `prev-${i}`, storagePath: caminho(i, 'PREVIEW') }] },
})
const linhaFila = (_: unknown, i: number) => ({
  id: `p${i + 1}`, number: i + 1, status: 'EM_PRODUCAO', deliveryType: 'RETIRADA', createdAt: agora,
  customer: { name: `Cliente ${i + 1}` }, shippingZone: null, items: [itens(i)],
})
const prisma: any = {
  payment: { findMany: async () => [] },
  order: {
    groupBy: async () => [{ status: 'EM_PRODUCAO', _count: { _all: ARTES.length } }],
    count: async () => 0,
    findMany: async () => ARTES.map(linhaFila),
    findUnique: async ({ where }: any) => {
      const i = Number(where.trackingToken.slice(1)) - 1
      return { number: i + 1, status: 'EM_PRODUCAO', paymentStatus: 'PAGO', deliveryType: 'RETIRADA', total: '39.90', items: [itens(i)], statusHistory: [] }
    },
  },
  orderItem: { groupBy: async () => [] },
  productVariant: { findMany: async () => [], count: async () => 0 },
  importJob: { findFirst: async () => null },
  artFile: {
    findUnique: async ({ where }: any) => {
      const [tipo, n] = where.id.split('-')
      const type = tipo === 'hd' ? 'FINAL_HD' : 'PREVIEW'
      return { id: where.id, type, storagePath: caminho(Number(n), type), mimeType: 'image/png' }
    },
  },
}
const dashboard = new DashboardService(prisma, storage)
const artes = new ArtFilesService(prisma, storage)
const pedidos = new OrdersService(prisma, {} as never, storage)
const arquivo = (id: string, type: string) => ({ id, type, mimeType: 'image/png', sizeBytes: 120000, width: 2000, height: 900 })
const detalhe = (i: number) => ({
  id: `p${i + 1}`, number: i + 1, status: 'EM_PRODUCAO', paymentStatus: 'PAGO', total: '39.90', subtotal: '39.90', shippingFee: '0', deliveryType: 'RETIRADA', createdAt: agora.toISOString(), notes: null,
  customer: { id: 'c', name: `Cliente ${i + 1}`, email: 'cliente@example.com', whatsapp: '(83) 90000-0000' },
  items: [{ id: `item-000${i}`, productName: ARTES[i].produto, variantName: 'Branco', unitPrice: '39.90', quantity: 1, totalPrice: '39.90', customization: { mode: 'EDITOR_2D', text: 'Feliz dia', notes: null, positioningNotes: null, designJson: null, files: [arquivo(`hd-${i}`, 'FINAL_HD'), arquivo(`prev-${i}`, 'PREVIEW')] } }],
  payments: [{ id: 'g', method: 'PIX', status: 'PAGO' }],
  statusHistory: [{ id: 'h', toStatus: 'RECEBIDO', createdAt: agora.toISOString(), changedBy: null }],
})
let chamadasDownload: string[] = []
const apiFalsa = await ouvir(async (req, res) => {
  const cors = { 'access-control-allow-origin': req.headers.origin ?? '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type' }
  if (req.method === 'OPTIONS') return void res.writeHead(204, cors).end()
  const u = new URL(req.url!, 'http://api')
  const p = u.pathname.replace('/api', '')
  const json = (c: unknown, s = 200) => void res.writeHead(s, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify(c))
  try {
    if (req.method !== 'GET') return json({ message: 'somente leitura' }, 405)
    if (p === '/auth/me') return json({ usuario: { email: 'teste@example.com' } })
    if (p === '/dashboard/lote') return json(await dashboard.lote(u.searchParams.get('incluir')!.split(',') as never, 'mes'))
    const a = p.match(/^\/art-files\/([^/]+)\/download$/)
    if (a) {
      chamadasDownload.push(a[1])
      return json(await artes.urlDownload(a[1]))
    }
    const t = p.match(/^\/orders\/tracking\/(.+)$/)
    if (t) return json(await pedidos.findByTrackingToken(t[1]))
    const o = p.match(/^\/orders\/p(\d+)$/)
    if (o) return json(detalhe(Number(o[1]) - 1))
    if (p === '/orders') return json({ data: ARTES.map((_, i) => detalhe(i)), meta: { total: ARTES.length, page: 1, limit: 20, totalPages: 1 } })
    return json({ message: 'simulado' }, 404)
  } catch (e) {
    return json({ message: String(e) }, 500)
  }
})

// ───────── Front ─────────
process.env.VITE_API_URL = `${apiFalsa.url}/api`
const vite = await import(pathToFileURL(path.join(frontend, 'node_modules/vite/dist/node/index.js')).href)
process.chdir(frontend)
// Build próprio numa pasta temporária (nunca em frontend/dist): rápido e imune a edições durante o teste.
const outDir = process.env.OUT_DIR ?? path.join(tmpdir(), 'layne-build-miniaturas')
await vite.build({ root: frontend, logLevel: 'error', build: { outDir, emptyOutDir: true } })
const dev = await vite.preview({ root: frontend, logLevel: 'error', build: { outDir }, preview: { port: 5199, strictPort: true } })
const base = 'http://localhost:5199'
const navegador = await chromium.launch({ channel: 'msedge' })
const res: any = { cache: {}, exibicao: [], erros: [] as string[] }

const nova = async (largura: number, altura: number, dpr = 1) => {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: dpr })
  const page = await ctx.newPage()
  page.on('pageerror', (e: Error) => res.erros.push(e.message))
  return { ctx, page }
}
const esperarImagens = async (page: any) => {
  await page.waitForTimeout(700)
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15000 })
}
const filaNaTela = (page: any) => page.getByRole('group', { name: 'Fila de produção' })
async function abrirVisao(page: any) {
  await page.goto(`${base}/admin`)
  await filaNaTela(page).waitFor({ timeout: 60000 })
  await filaNaTela(page).scrollIntoViewIfNeeded()
  await page.waitForFunction((n: number) => document.querySelectorAll('tbody img').length === n, ARTES.length)
  await esperarImagens(page)
}
const srcs = (page: any) => filaNaTela(page).locator('tbody img').evaluateAll((els: Element[]) => els.map((e) => e.getAttribute('src')))
const contar = () => {
  const r = { downloadsNoR2: hits.length, bytes: hits.reduce((s, h) => s + h.bytes, 0), naoOk: hits.filter((h) => h.status !== 200).length, chamadasApiDownload: chamadasDownload.length }
  hits = []
  chamadasDownload = []
  return r
}

// 1. Cache: mesma sessão do navegador, página recarregada várias vezes.
for (const m of (process.env.FASE === 'exibicao' ? [] : ['antes', 'depois']) as Modo[]) {
  modo = m
  adianto = 0
  const { ctx, page } = await nova(1440, 900)
  contar()
  const r: any = {}
  await abrirVisao(page)
  r.cabecalho = hits[0]?.cacheControl ?? null
  r.primeiraAbertura = contar()
  const urls = await srcs(page)
  await page.waitForTimeout(1100) // a assinatura antiga muda a cada segundo
  await page.reload()
  await abrirVisao(page)
  r.recarregar = { ...contar(), mesmasUrls: JSON.stringify(await srcs(page)) === JSON.stringify(urls) }
  await page.waitForTimeout(1100)
  await abrirVisao(page)
  r.abrirDeNovo = contar()
  await page.waitForTimeout(1100)
  await page.goto(`${base}/admin/producao?pedido=p1`)
  const grande = page.getByRole('img', { name: 'Arte final enviada pelo cliente' })
  await grande.waitFor()
  await esperarImagens(page)
  r.fichaProducaoAposRecarga = { ...contar(), mesmaUrl: (await grande.getAttribute('src')) === urls[0] }
  await page.goto(`${base}/pedido/t1`)
  const doCliente = page.getByRole('img', { name: `Arte de ${ARTES[0].produto}` })
  await doCliente.waitFor()
  await esperarImagens(page)
  r.acompanhamento = { ...contar(), mesmaUrl: (await doCliente.getAttribute('src')) === urls[0] }
  // Arte em alta: URL nova e download do R2 a cada clique.
  await page.goto(`${base}/admin/producao?pedido=p1`)
  await grande.waitFor()
  await esperarImagens(page)
  contar()
  const consultas: string[] = []
  const semCache: Array<string | null> = []
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(1100)
    const baixando = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Arte em alta (PNG)' }).click()
    await baixando
    consultas.push(...hits.map((h) => h.query))
    semCache.push(...hits.map((h) => h.cacheControl))
    hits = []
  }
  r.arteEmAlta = { downloadsNoR2: consultas.length, urlsDiferentes: new Set(consultas).size, cacheControl: semCache, expira: consultas.map((q) => new URLSearchParams(q).get('X-Amz-Expires')) }
  chamadasDownload = []
  if (m === 'depois') {
    // Passada a janela de 10 min no servidor: URL nova, um download por imagem.
    adianto = 10 * 60 * 1000
    await abrirVisao(page)
    r.janelaSeguinte = { ...contar(), urlsTrocaram: (await srcs(page)).every((s: string, i: number) => s !== urls[i]) }
    await page.reload()
    await abrirVisao(page)
    r.janelaSeguinteRecarregar = contar()
  }
  res.cache[m] = r
  await ctx.close()
}
adianto = 0

if (process.env.FASE !== 'exibicao') {
  writeFileSync(path.join(aqui, 'resultado-cache.json'), JSON.stringify(res.cache, null, 2))
  console.log('cache ok', JSON.stringify(res.cache))
}

async function abrirCom(page: any, url: string, alvo: any) {
  for (let tentativa = 1; ; tentativa++) {
    await page.goto(url)
    try {
      return await alvo.waitFor({ timeout: 20000 })
    } catch (e) {
      const texto = (await page.locator('body').innerText()).slice(0, 300).replace(/\s+/g, ' ')
      res.erros.push(`tentativa ${tentativa} sem imagem em ${url} (${modo}): ${texto}`)
      console.log(res.erros.at(-1))
      await page.screenshot({ path: path.join(tmpdir(), `falha-${tentativa}.png`) })
      if (tentativa === 3) throw e
    }
  }
}

// 2. Tamanho exibido x tamanho do arquivo, em cada tela que mostra o preview.
const medir = (loc: any) =>
  loc.evaluate((img: HTMLImageElement) => {
    const s = getComputedStyle(img)
    const r = img.getBoundingClientRect()
    let w = r.width - 2 * parseFloat(s.borderLeftWidth)
    let h = r.height - 2 * parseFloat(s.borderTopWidth)
    // Área realmente pintada com object-fit: contain.
    const k = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    w = img.naturalWidth * k
    h = img.naturalHeight * k
    return { arquivo: [img.naturalWidth, img.naturalHeight], pintado: [Math.round(w), Math.round(h)], pxPorPxDoAparelho: Math.round((1 / (k * devicePixelRatio)) * 100) / 100 }
  })
const TELAS: Array<[number, number, number]> = [[390, 844, 3], [820, 1180, 2], [1366, 768, 1], [1440, 900, 2], [1920, 1080, 1]]
const filtro = process.env.TELAS?.split(',').map(Number)
for (const [w, h, dpr] of process.env.FASE === 'cache' ? [] : TELAS.filter((t) => !filtro || filtro.includes(t[0]))) {
  for (const m of ['antes', 'depois'] as Modo[]) {
    modo = m
    const { ctx, page } = await nova(w, h, dpr)
    const linha = (local: string, i: number, medida: object) => (res.exibicao.push({ tela: `${w}x${h}@${dpr}x`, modo: m, local, arte: ARTES[i].chave, ...medida }), process.env.DEBUG_TEMPO && console.log(Date.now() % 1000000, w, m, local, i))
    await abrirVisao(page)
    for (let i = 0; i < ARTES.length; i++) linha('fila-miniatura', i, await medir(filaNaTela(page).locator('tbody img').nth(i)))
    for (let i = 0; i < ARTES.length; i++) {
      const arte = page.getByRole('img', { name: 'Arte final enviada pelo cliente' })
      await abrirCom(page, `${base}/admin/producao?pedido=p${i + 1}`, arte)
      await esperarImagens(page)
      linha('ficha-producao', i, await medir(arte))
      if (i < 2 && (w === 1440 || w === 390)) await arte.screenshot({ path: path.join(aqui, `ficha-producao-${w}-${ARTES[i].chave}-${m}.png`) })
      await page.getByRole('button', { name: 'Na caneca' }).click()
      const caneca = page.getByRole('img', { name: 'Arte aplicada na caneca' }).locator('img')
      await caneca.waitFor()
      await esperarImagens(page)
      linha('ficha-na-caneca', i, await medir(caneca))
      const item = page.getByRole('img', { name: `Arte de ${ARTES[i].produto}` })
      await page.goto(`${base}/admin/pedidos?pedido=p${i + 1}`)
      await page.waitForTimeout(500)
      await item.waitFor()
      await item.scrollIntoViewIfNeeded()
      await esperarImagens(page)
      linha('ficha-pedido', i, await medir(item))
      if (i < 2 && (w === 820 || w === 390)) await item.screenshot({ path: path.join(aqui, `ficha-pedido-${w}-${ARTES[i].chave}-${m}.png`) })
      await page.goto(`${base}/pedido/t${i + 1}`)
      const cliente = page.getByRole('img', { name: `Arte de ${ARTES[i].produto}` })
      await cliente.waitFor()
      await esperarImagens(page)
      linha('acompanhamento', i, await medir(cliente))
    }
    res.erros.push(...hits.filter((x) => x.status !== 200).map((x) => `R2 ${x.status} ${x.chave}`))
    hits = []
    await ctx.close()
  }
}

await navegador.close()
await dev.close()
r2.fechar()
apiFalsa.fechar()
if (res.exibicao.length) writeFileSync(path.join(aqui, `resultado-exibicao-${process.env.TELAS ?? 'todas'}.json`), JSON.stringify(res, null, 2))
console.log('tela | local | arte | antes: arquivo/tela/razão | depois: arquivo/tela/razão')
for (const d of res.exibicao.filter((x: any) => x.modo === 'depois')) {
  const a = res.exibicao.find((x: any) => x.modo === 'antes' && x.tela === d.tela && x.local === d.local && x.arte === d.arte)
  const f = (x: any) => `${x.arquivo.join('x')} ${x.pintado.join('x')} ${x.pxPorPxDoAparelho}`
  console.log([d.tela, d.local, d.arte.replace(/-(foto|cor-texto)$/, ''), f(a), f(d)].join(' | '))
}
console.log('erros', res.erros)
process.exit(0)
