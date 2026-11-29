// Mede o ArtFile PREVIEW gerado pelo exportarArteHD real (módulos servidos pelo Vite), no Edge.
// Nada é enviado: /api e qualquer endereço externo são bloqueados no navegador.
// Uso: node medir-preview.mjs <antes|depois|safari>   (front em http://localhost:5173)
// "antes" só vale com o exportarArte.ts anterior; os arquivos gerados na época estão em previews-antes/.
// PLAYWRIGHT_CORE aponta para a pasta de um playwright-core instalado.
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = path.dirname(fileURLToPath(import.meta.url))
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core')
const rotulo = process.argv[2] ?? 'depois'
const base = process.env.BASE ?? 'http://localhost:5173'
const pasta = path.join(aqui, `previews-${rotulo}`)
mkdirSync(pasta, { recursive: true })

const navegador = await chromium.launch({ channel: 'msedge' })
const page = await navegador.newPage()
const erros = []
page.on('pageerror', (e) => erros.push(e.message))
await page.route('**/*', (r) => {
  const u = new URL(r.request().url())
  if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue()
  if (u.hostname !== 'localhost' || u.pathname.startsWith('/api/')) return r.abort()
  return r.continue()
})
// "safari": o toBlob não gera WebP e entrega PNG, como no Safari.
if (rotulo === 'safari')
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (cb, tipo, q) {
      return original.call(this, cb, tipo === 'image/webp' ? 'image/png' : tipo, q)
    }
  })
await page.goto(`${base}/catalogo`)

const linhas = await page.evaluate(async () => {
  const dir = '/src/features/products/'
  const [{ exportarArteHD }, { criarFaixa }, { areaDe }, { TODOS_PRODUTOS }] = await Promise.all(
    ['exportarArte.ts', 'personalizacao.ts', 'areasImpressao.ts', 'mock/produtos.ts'].map((m) => import(dir + m)),
  )

  // "Foto" sintética e repetível: degradê, manchas e um pouco de ruído.
  function foto(w, h) {
    let s = 7
    const sorte = () => (s = (s * 48271) % 2147483647) / 2147483647
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    const grad = g.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#2b5876')
    grad.addColorStop(0.5, '#e8a87c')
    grad.addColorStop(1, '#4e4376')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 260; i++) {
      g.beginPath()
      g.arc(sorte() * w, sorte() * h, 6 + sorte() * 90, 0, Math.PI * 2)
      g.fillStyle = `hsla(${sorte() * 360}, 60%, ${30 + sorte() * 50}%, ${0.15 + sorte() * 0.5})`
      g.fill()
    }
    const d = g.getImageData(0, 0, w, h)
    for (let i = 0; i < d.data.length; i += 4) {
      const r = (sorte() - 0.5) * 14
      d.data[i] += r
      d.data[i + 1] += r
      d.data[i + 2] += r
    }
    g.putImageData(d, 0, 0)
    return new Promise((ok) => c.toBlob((b) => ok({ url: URL.createObjectURL(b), nome: 'foto.png', largura: w, altura: h }), 'image/png'))
  }
  const imagem = await foto(1600, 1600)

  const carregar = (blob) =>
    new Promise((ok, erro) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = erro
      img.src = URL.createObjectURL(blob)
    })
  const pixels = (img, w, h) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    g.imageSmoothingQuality = 'high'
    g.drawImage(img, 0, 0, w, h)
    return g.getImageData(0, 0, w, h).data
  }
  /** PSNR (dB) do preview contra o HD reduzido sem perda, compondo sobre branco. */
  function psnr(a, b) {
    let soma = 0
    for (let i = 0; i < a.length; i += 4) {
      for (let k = 0; k < 3; k++) {
        const x = (a[i + k] * a[i + 3]) / 255 + 255 - a[i + 3]
        const y = (b[i + k] * b[i + 3]) / 255 + 255 - b[i + 3]
        soma += (x - y) ** 2
      }
    }
    const mse = soma / ((a.length / 4) * 3)
    return mse === 0 ? null : Math.round(10 * Math.log10(255 ** 2 / mse) * 10) / 10
  }
  const sha = async (blob) =>
    [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16)
  const dataUrl = (blob) =>
    new Promise((ok) => {
      const r = new FileReader()
      r.onload = () => ok(r.result)
      r.readAsDataURL(blob)
    })

  const saida = []
  const ids = ['caneca-branca', 'copo-termico', 'garrafa-termica-glitter', 'azulejo-15x15', 'azulejo-15x20', 'azulejo-10x30', 'azulejo-30x40']
  for (const id of ids) {
    const produto = TODOS_PRODUTOS.find((p) => p.id === id)
    const faixa = criarFaixa(produto.arte, areaDe(produto.arte, produto.impressao), produto.impressao)
    const lado = produto.impressao.modo === 'VOLTA' ? 'volta' : 'frente'
    const comum = { lado, x: 0.5, y: 0.5, rotacao: 0 }
    const texto = { ...comum, id: 't', tipo: 'texto', escala: 0.7, texto: 'Feliz dia, Ana!', fonte: 'montserrat', cor: '#d6336c' }
    const cenarios = {
      texto: { elementos: [texto], fundo: null },
      foto: { elementos: [{ ...texto, cor: '#ffffff' }], fundo: { tipo: 'imagem', imagem } },
      'foto-solta': { elementos: [{ ...comum, id: 'i', tipo: 'imagem', escala: 1, imagem }], fundo: null },
      'cor-texto': { elementos: [texto], fundo: { tipo: 'cor', cor: '#ffe8a3' } },
    }
    for (const [cenario, c] of Object.entries(cenarios)) {
      const arte = await exportarArteHD({ faixa, lados: [lado], ...c })
      const p = await carregar(arte.preview)
      const hd = await carregar(arte.hd)
      const [w, h] = [p.naturalWidth, p.naturalHeight]
      saida.push({
        produto: id,
        cenario,
        hd: { w: arte.largura, h: arte.altura, bytes: arte.hd.size, sha: await sha(arte.hd) },
        preview: { w, h, bytes: arte.preview.size, tipo: arte.preview.type, psnrDb: psnr(pixels(hd, w, h), pixels(p, w, h)), alfaCanto: pixels(p, w, h)[3] },
        sacolaBytes: arte.miniatura.length,
        dados: await dataUrl(arte.preview),
      })
    }
  }
  return saida
})

for (const l of linhas) {
  const ext = l.preview.tipo.split('/')[1]
  writeFileSync(path.join(pasta, `${l.produto}-${l.cenario}.${ext}`), Buffer.from(l.dados.split(',')[1], 'base64'))
  delete l.dados
}
await navegador.close()
writeFileSync(path.join(aqui, `medidas-${rotulo}.json`), JSON.stringify({ linhas, erros }, null, 2))
console.log(['produto', 'cenario', 'hd', 'preview', 'tipo', 'bytes', 'psnr', 'sacola'].join('\t'))
for (const l of linhas)
  console.log([l.produto, l.cenario, `${l.hd.w}x${l.hd.h}`, `${l.preview.w}x${l.preview.h}`, l.preview.tipo, l.preview.bytes, l.preview.psnrDb, l.sacolaBytes].join('\t'))
console.log('total preview', linhas.reduce((s, l) => s + l.preview.bytes, 0), 'erros', erros)
