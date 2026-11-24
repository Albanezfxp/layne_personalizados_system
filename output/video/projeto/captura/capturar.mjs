// Captura das telas reais da Layne para o filme de prévia.
//
// Uso:  node capturar.mjs <passe> [--seco]
//   passes: celular | caneca | painel
//   --seco  só percorre o fluxo e tira prints de conferência (sem screencast)
//
// Regras desta captura (não negociáveis):
//  - Nenhuma requisição chega ao backend: tudo em **/api/** é respondido aqui com JSON fictício
//    e qualquer coisa para localhost:3000 é abortada. Também nada sai para a internet.
//  - Nada no código do site é alterado; ajustes só por CSS injetado (barras de rolagem etc.).

import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const EXE = 'C:/Users/gabri/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe'
const SITE = 'http://localhost:5173'
const AQUI = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1')
const FFMPEG = path.join(AQUI, 'node_modules/.video-bin/ffmpeg.exe')
const TEMP = process.env.CAPTURA_TEMP || path.join(AQUI, '.temp')
const SAIDA = path.resolve(AQUI, '../../../playwright/video-capturas')
const FOTO = process.env.CAPTURA_FOTO // foto CC0 usada no upload

const passe = process.argv[2]
const seco = process.argv.includes('--seco')
if (!['celular', 'caneca', 'painel'].includes(passe)) {
  console.error('passe inválido: use celular | caneca | painel')
  process.exit(1)
}

const pastaPasse = path.join(TEMP, passe)
fs.rmSync(pastaPasse, { recursive: true, force: true })
fs.mkdirSync(path.join(pastaPasse, 'frames'), { recursive: true })
fs.mkdirSync(SAIDA, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ---------------- Rede: tudo falso, nada chega ao backend ---------------- */

const estadoFalso = { status: 'RECEBIDO' }
const pedidoFalso = () => ({
  number: 1060,
  status: estadoFalso.status,
  deliveryType: 'RETIRADA',
  total: '39.90',
  items: [{ productName: 'Caneca de porcelana 325 ml', variantName: 'Branco', quantity: 1, totalPrice: '39.90' }],
})
const registroRede = []

async function blindarRede(contexto) {
  await contexto.route('**/*', async (rota) => {
    const req = rota.request()
    const url = new URL(req.url())
    const metodo = req.method()
    // Cabeçalhos CORS: valem tanto para o proxy do Vite (/api na 5173) quanto para VITE_API_URL na 3000.
    const cors = {
      'access-control-allow-origin': SITE,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    }
    if (url.hostname === 'localhost' && url.pathname.startsWith('/api/') && metodo === 'OPTIONS') {
      registroRede.push({ acao: 'falsa', metodo, url: req.url(), status: 204 })
      return rota.fulfill({ status: 204, headers: cors, body: '' })
    }
    if (url.hostname !== 'localhost' || (url.port === '3000' && !url.pathname.startsWith('/api/'))) {
      registroRede.push({ acao: 'abortada', metodo, url: req.url() })
      return rota.abort('blockedbyclient')
    }
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.replace(/^\/api/, '')
      let corpo = { erro: 'rota falsa inexistente' }
      let status = 200
      if (metodo === 'POST' && p === '/customers/upsert') corpo = { id: 'cliente-demo' }
      else if (metodo === 'POST' && p === '/orders') corpo = { id: 'pedido-demo', number: 1060, trackingToken: 'demo-7f3k9q2xw8' }
      else if (metodo === 'POST' && p === '/order-items') corpo = { id: 'item-demo' }
      else if (metodo === 'POST' && p === '/item-customizations') corpo = { id: 'personalizacao-demo' }
      else if (metodo === 'POST' && /^\/orders\/[^/]+\/notify-received$/.test(p)) corpo = { ok: true }
      else if (metodo === 'GET' && p.startsWith('/orders/tracking/')) corpo = pedidoFalso()
      else status = 404
      registroRede.push({ acao: 'falsa', metodo, url: req.url(), status })
      await sleep(metodo === 'POST' ? 220 : 120)
      return rota.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(corpo) })
    }
    return rota.continue()
  })
}

/* ---------------- Gravação por CDP screencast ---------------- */

const marcas = []
let t0Relogio = null
function marcar(nome, extra = {}) {
  marcas.push({ nome, epoch: Date.now() / 1000, ...extra })
  console.log(`  · ${nome}`, Object.keys(extra).length ? JSON.stringify(extra) : '')
}

async function iniciarScreencast(pagina, qualidade = 92) {
  const cdp = await pagina.context().newCDPSession(pagina)
  const quadros = []
  let n = 0
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const nome = `f${String(n++).padStart(6, '0')}.jpg`
    fs.writeFileSync(path.join(pastaPasse, 'frames', nome), Buffer.from(data, 'base64'))
    quadros.push({ arquivo: nome, t: metadata.timestamp })
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId })
    } catch {}
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: qualidade, everyNthFrame: 1 })
  return {
    parar: async () => {
      await cdp.send('Page.stopScreencast')
      await sleep(300)
      return quadros
    },
  }
}

function montarVideo(quadros, nomeSaida) {
  if (quadros.length < 2) throw new Error('screencast sem quadros suficientes')
  const linhas = ['ffconcat version 1.0']
  for (let i = 0; i < quadros.length; i++) {
    const dur = i < quadros.length - 1 ? Math.max(0.001, quadros[i + 1].t - quadros[i].t) : 0.6
    linhas.push(`file 'frames/${quadros[i].arquivo}'`, `duration ${dur.toFixed(4)}`)
  }
  linhas.push(`file 'frames/${quadros.at(-1).arquivo}'`)
  const lista = path.join(pastaPasse, 'lista.ffconcat')
  fs.writeFileSync(lista, linhas.join('\n'))
  const destino = path.join(SAIDA, nomeSaida)
  execFileSync(
    FFMPEG,
    ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-g', '15', '-movflags', '+faststart', destino],
    { cwd: pastaPasse, stdio: 'inherit' },
  )
  return destino
}

/* ---------------- Ajudantes de interação ---------------- */

const CSS_CAPTURA = `
  html { scroll-behavior: auto !important; }
  ::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; }
  * { scrollbar-width: none !important; }
`

async function prepararPagina(pagina) {
  await pagina.addInitScript((css) => {
    const aplicar = () => {
      if (document.getElementById('__captura')) return
      const s = document.createElement('style')
      s.id = '__captura'
      s.textContent = css
      document.documentElement.appendChild(s)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', aplicar)
    else aplicar()
  }, CSS_CAPTURA)
}

/** Rolagem com curva (ease-in-out cúbica), no ritmo que a gente escolhe. */
async function rolarAte(pagina, y, ms = 1100) {
  await pagina.evaluate(
    async ({ y, ms }) => {
      const inicio = window.scrollY
      const max = document.documentElement.scrollHeight - window.innerHeight
      const alvo = Math.max(0, Math.min(max, y))
      const d = alvo - inicio
      const t0 = performance.now()
      const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
      await new Promise((res) => {
        function passo(agora) {
          const p = Math.min(1, (agora - t0) / ms)
          window.scrollTo(0, inicio + d * ease(p))
          if (p < 1) requestAnimationFrame(passo)
          else res()
        }
        requestAnimationFrame(passo)
      })
    },
    { y, ms },
  )
}

/** Rola para deixar o elemento com o topo em `margem` px do topo da tela. */
async function rolarPara(pagina, locator, margem = 90, ms = 1100) {
  const topo = await locator.evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
  await rolarAte(pagina, topo - margem, ms)
}

async function tocar(pagina, locator, rotulo) {
  const caixa = await locator.boundingBox()
  if (!caixa) throw new Error(`sem caixa para ${rotulo}`)
  const x = caixa.x + caixa.width / 2
  const y = caixa.y + caixa.height / 2
  marcar('toque', { rotulo, x: Math.round(x), y: Math.round(y) })
  await pagina.touchscreen.tap(x, y)
}

async function clicar(pagina, locator, rotulo) {
  const caixa = await locator.boundingBox()
  if (!caixa) throw new Error(`sem caixa para ${rotulo}`)
  const x = caixa.x + caixa.width / 2
  const y = caixa.y + caixa.height / 2
  marcar('clique', { rotulo, x: Math.round(x), y: Math.round(y) })
  await pagina.mouse.move(x, y, { steps: 12 })
  await sleep(120)
  await pagina.mouse.down()
  await sleep(70)
  await pagina.mouse.up()
}

async function conferir(pagina, nome) {
  const arq = path.join(SAIDA, `conferencia-${passe}-${nome}.png`)
  await pagina.screenshot({ path: arq })
}

/* ---------------- Passe 1: o cliente no celular ---------------- */

async function passeCelular(pagina) {
  await pagina.goto(`${SITE}/catalogo`, { waitUntil: 'networkidle' })
  await pagina.evaluate(() => window.localStorage.clear())
  await pagina.reload({ waitUntil: 'networkidle' })
  await pagina.getByRole('heading', { name: 'Do seu jeito.' }).waitFor()
  await sleep(900)
  if (seco) await conferir(pagina, '01-catalogo')

  const gravador = seco ? null : await iniciarScreencast(pagina)
  await sleep(600)
  marcar('catalogo:inicio')
  await sleep(2600)
  marcar('catalogo:rola')
  await rolarPara(pagina, pagina.getByRole('heading', { name: 'Todos os produtos' }), 70, 1500)
  await sleep(1200)
  marcar('catalogo:grade')
  await rolarAte(pagina, await pagina.evaluate(() => window.scrollY + 230), 900)
  await sleep(900)
  if (seco) await conferir(pagina, '02-grade')
  const botaoCaneca = pagina.getByRole('button', { name: 'Personalizar Caneca de porcelana 325 ml' })
  await tocar(pagina, botaoCaneca, 'Personalizar caneca')
  await pagina.getByRole('heading', { name: 'Caneca de porcelana 325 ml' }).waitFor()
  marcar('produto:inicio')
  await sleep(2200)
  if (seco) await conferir(pagina, '03-produto')

  marcar('produto:rola-personalize')
  await rolarPara(pagina, pagina.getByRole('region', { name: 'Personalize' }), 64, 1300)
  await sleep(900)
  const estilo = pagina.getByText('Foto e nome', { exact: true })
  await tocar(pagina, estilo, 'Estilo Foto e nome')
  await sleep(900)
  if (seco) await conferir(pagina, '04-estilo')
  await tocar(pagina, pagina.getByRole('button', { name: 'Continuar' }), 'Continuar (estilo)')
  await pagina.getByRole('heading', { name: 'Preencha os espaços' }).waitFor()
  marcar('preencher:inicio')
  await sleep(700)
  await rolarPara(pagina, pagina.getByRole('heading', { name: 'Preencha os espaços' }), 150, 700)
  await sleep(600)

  const botaoFoto = pagina.getByRole('button', { name: 'Escolher do celular' })
  const caixaFoto = await botaoFoto.boundingBox()
  marcar('toque', { rotulo: 'Escolher do celular', x: Math.round(caixaFoto.x + caixaFoto.width / 2), y: Math.round(caixaFoto.y + caixaFoto.height / 2) })
  await sleep(250)
  const entradaFoto = pagina.locator('input[type=file]').first()
  await entradaFoto.setInputFiles(FOTO)
  marcar('foto:enviada')
  await sleep(1500)
  if (seco) await conferir(pagina, '05-foto')

  const campoNome = pagina.getByRole('textbox', { name: 'Nome', exact: true })
  await tocar(pagina, campoNome, 'Campo Nome')
  await sleep(350)
  marcar('nome:digita')
  await pagina.keyboard.type('Mel e Bento', { delay: 135 })
  marcar('nome:fim')
  await sleep(1200)
  if (seco) await conferir(pagina, '06-nome')

  await tocar(pagina, pagina.getByRole('button', { name: 'Continuar' }), 'Continuar (preencher)')
  await pagina.getByRole('heading', { name: 'Escolha as cores' }).waitFor()
  marcar('cores:inicio')
  await sleep(800)
  await rolarPara(pagina, pagina.getByRole('heading', { name: 'Escolha as cores' }), 150, 700)
  await sleep(900)
  if (seco) await conferir(pagina, '07-cores')

  const aprovar = pagina.getByText('Quero aprovar a arte antes de produzir')
  await tocar(pagina, aprovar, 'Quero aprovar a arte')
  marcar('aprovar:marcado')
  await sleep(1400)
  if (seco) await conferir(pagina, '08-aprovar')

  await tocar(pagina, pagina.getByRole('button', { name: /^Adicionar ·/ }), 'Adicionar')
  marcar('adicionado')
  await sleep(1800)
  if (seco) await conferir(pagina, '09-adicionado')

  // A sacola: pelo ícone do cabeçalho (rola para o topo antes, como a pessoa faria)
  await rolarAte(pagina, 0, 800)
  await sleep(300)
  await tocar(pagina, pagina.getByRole('button', { name: /^Carrinho/ }).first(), 'Sacola')
  await sleep(1200)
  if (!pagina.url().includes('/carrinho')) {
    if (seco) await conferir(pagina, '09b-depois-sacola')
    const linkSacola = pagina.getByRole('link', { name: /sacola|carrinho/i }).first()
    if (await linkSacola.count()) await tocar(pagina, linkSacola, 'Ir para a sacola')
    else await pagina.goto(`${SITE}/carrinho`, { waitUntil: 'networkidle' })
  }
  await pagina.waitForURL('**/carrinho')
  marcar('sacola:inicio')
  await sleep(2000)
  if (seco) await conferir(pagina, '10-sacola')

  await tocar(pagina, pagina.getByRole('button', { name: 'Confirmar', exact: true }), 'Confirmar sacola')
  marcar('checkout:inicio')
  await sleep(2600)
  if (seco) await conferir(pagina, '11-checkout')

  const nome = pagina.getByRole('textbox', { name: 'Nome completo' })
  await tocar(pagina, nome, 'Nome completo')
  await pagina.keyboard.type('Maria Souza', { delay: 95 })
  await sleep(300)
  const zap = pagina.getByRole('textbox', { name: 'WhatsApp' })
  await tocar(pagina, zap, 'WhatsApp')
  await pagina.keyboard.type('11900000000', { delay: 85 })
  await sleep(300)
  const email = pagina.getByRole('textbox', { name: 'E-mail' })
  await tocar(pagina, email, 'E-mail')
  await pagina.keyboard.type('maria@example.com', { delay: 70 })
  marcar('dados:fim')
  await sleep(900)
  if (seco) await conferir(pagina, '12-dados')

  const retirada = pagina.getByText('Retirar na loja')
  await rolarPara(pagina, retirada, 260, 900)
  await sleep(400)
  await tocar(pagina, retirada, 'Retirar na loja')
  marcar('entrega:retirada')
  await sleep(1100)
  const pix = pagina.getByText('Pix', { exact: true }).last()
  await rolarPara(pagina, pix, 300, 900)
  await sleep(400)
  await tocar(pagina, pix, 'Pix')
  marcar('pagamento:pix')
  await sleep(1100)
  if (seco) await conferir(pagina, '13-pix')

  const finalizar = pagina.getByRole('button', { name: /Finalizar pedido/ })
  await rolarPara(pagina, finalizar, 420, 800)
  await sleep(400)
  await tocar(pagina, finalizar, 'Finalizar pedido')
  await pagina.getByRole('heading', { name: /Pedido #1060 realizado/ }).waitFor({ timeout: 15000 })
  marcar('pedido:realizado')
  await sleep(2400)
  if (seco) await conferir(pagina, '14-realizado')

  await tocar(pagina, pagina.getByRole('link', { name: 'Acompanhar pedido' }), 'Acompanhar pedido')
  await pagina.getByRole('heading', { name: 'Pedido recebido' }).waitFor()
  marcar('acompanhar:recebido')
  await sleep(2600)
  if (seco) await conferir(pagina, '15-recebido')

  // A etapa avança (o status vem do backend; aqui, da resposta falsa)
  estadoFalso.status = 'EM_PRODUCAO'
  marcar('acompanhar:recarrega-producao')
  await pagina.reload()
  await pagina.getByRole('heading', { name: 'Em produção' }).waitFor()
  marcar('acompanhar:producao')
  await sleep(2200)
  if (seco) await conferir(pagina, '16-producao')
  estadoFalso.status = 'PRONTO'
  marcar('acompanhar:recarrega-pronto')
  await pagina.reload()
  await pagina.getByRole('heading', { name: 'Pronto', exact: true }).waitFor()
  marcar('acompanhar:pronto')
  await sleep(2400)
  if (seco) await conferir(pagina, '17-pronto')

  return gravador
}

/* ---------------- Passe 2: a caneca em close (prévia ao vivo) ---------------- */

async function passeCaneca(pagina) {
  await pagina.goto(`${SITE}/produto/caneca-porcelana-325?cor=branco`, { waitUntil: 'networkidle' })
  await pagina.evaluate(() => window.localStorage.clear())
  await pagina.reload({ waitUntil: 'networkidle' })
  await pagina.getByRole('heading', { name: 'Caneca de porcelana 325 ml' }).waitFor()
  await sleep(1200)
  // Sem rolar: tudo é acionado por script e a caneca fica parada no quadro.
  const clicarSemRolar = (loc) => loc.evaluate((el) => el.click())
  await clicarSemRolar(pagina.getByText('Foto e nome', { exact: true }))
  await sleep(200)
  await clicarSemRolar(pagina.getByRole('button', { name: 'Continuar' }))
  await pagina.getByRole('heading', { name: 'Preencha os espaços' }).waitFor()
  await pagina.evaluate(() => window.scrollTo(0, 0))
  await sleep(800)
  if (seco) await conferir(pagina, '01-vazia')

  // Stop-motion em alta resolução (DPR 3): um quadro por estado ou por passo do arrasto.
  // O screencast do CDP só entrega quadros no tamanho CSS; aqui cada quadro é um screenshot nítido.
  const area = await pagina.evaluate(() => {
    const alvo = [...document.querySelectorAll('svg, canvas')]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 200 && r.top < 400)
      .sort((a, b) => b.width * b.height - a.width * a.height)[0]
    return alvo ? { x: alvo.x, y: alvo.y, w: alvo.width, h: alvo.height } : null
  })
  if (!area) throw new Error('não achei a caneca')
  const recorte = { x: 0, y: Math.max(0, area.y - 14), width: 390, height: Math.min(560, area.h + 40) }
  marcar('caneca:area', { area, recorte })
  const sequencia = []
  let n = 0
  const quadro = async (rotulo, dur) => {
    const nome = `q${String(n++).padStart(4, '0')}.png`
    await pagina.screenshot({ path: path.join(pastaPasse, 'frames', nome), clip: recorte, animations: 'allow' })
    sequencia.push({ arquivo: nome, rotulo, dur })
  }
  const esperarPintura = () => pagina.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

  await quadro('vazia', 1.0)
  await pagina.locator('input[type=file]').first().setInputFiles(FOTO)
  // a foto entra (pode haver transição): alguns quadros seguidos
  for (let i = 0; i < 8; i++) {
    await sleep(60)
    await esperarPintura()
    await quadro('foto', 1 / 15)
  }
  await sleep(500)
  await quadro('foto-ok', 0.6)
  if (seco) await conferir(pagina, '02-foto')

  await pagina.getByRole('textbox', { name: 'Nome', exact: true }).evaluate((el) => el.focus({ preventScroll: true }))
  await pagina.evaluate(() => window.scrollTo(0, 0))
  for (const letra of 'Mel e Bento') {
    await pagina.keyboard.type(letra)
    await sleep(40)
    await esperarPintura()
    await pagina.evaluate(() => window.scrollTo(0, 0))
    await quadro(`letra:${letra}`, 0.135)
  }
  await sleep(300)
  await quadro('nome-ok', 0.8)
  if (seco) await conferir(pagina, '03-nome')

  // Gira com o dedo: arrasto horizontal em passos, um quadro por passo (30 fps)
  const cy = area.y + area.h * 0.5
  const arrastar = async (de, ate, passos, rotulo) => {
    await pagina.mouse.move(de, cy)
    await pagina.mouse.down()
    for (let i = 1; i <= passos; i++) {
      const p = i / passos
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
      await pagina.mouse.move(de + (ate - de) * e, cy, { steps: 1 })
      await esperarPintura()
      await quadro(rotulo, 1 / 30)
    }
    await pagina.mouse.up()
  }
  await arrastar(area.x + area.w * 0.72, area.x + area.w * 0.2, 54, 'gira')
  await sleep(200)
  await quadro('gira-ok', 0.5)
  await arrastar(area.x + area.w * 0.2, area.x + area.w * 0.72, 54, 'volta')
  await sleep(200)
  await quadro('volta-ok', 0.5)
  if (seco) await conferir(pagina, '04-girada')

  // Cores da caneca (a mesma escolha do passo "Cores")
  for (const cor of ['Rosa', 'Azul', 'Preto', 'Branco']) {
    const radio = pagina.getByRole('radio', { name: cor, exact: true }).first()
    await radio.evaluate((el) => el.click())
    await pagina.evaluate(() => window.scrollTo(0, 0))
    for (let i = 0; i < 6; i++) {
      await sleep(45)
      await esperarPintura()
      await quadro(`cor:${cor}`, 1 / 30)
    }
    await sleep(250)
    await quadro(`cor-ok:${cor}`, 0.7)
    if (seco) await conferir(pagina, `05-cor-${cor}`)
  }
  fs.writeFileSync(path.join(pastaPasse, 'sequencia.json'), JSON.stringify({ recorte, sequencia }, null, 2))
  return { stopMotion: sequencia }
}

/* ---------------- Passe 3: o painel da Layne ---------------- */

async function passePainel(pagina) {
  await pagina.goto(`${SITE}/admin`, { waitUntil: 'networkidle' })
  await pagina.getByRole('heading', { name: 'Visão geral' }).waitFor()
  await pagina.mouse.move(1430, 880)
  await sleep(1500)
  if (seco) await conferir(pagina, '01-painel')
  // Recarrega já gravando, para pegar a entrada da tela
  const gravador = seco ? null : await iniciarScreencast(pagina, 90)
  await sleep(300)
  marcar('painel:recarrega')
  await pagina.reload({ waitUntil: 'networkidle' })
  await pagina.getByRole('heading', { name: 'Visão geral' }).waitFor()
  marcar('painel:pronto')
  await sleep(2600)

  // Percorre o gráfico de vendas (a dica acompanha o mouse)
  const grafico = pagina.getByText('Vendas por dia').locator('xpath=ancestor::*[self::section or self::article][1]')
  const caixa = await grafico.boundingBox()
  marcar('painel:grafico', { caixa })
  if (caixa) {
    const y = caixa.y + caixa.height * 0.5
    await pagina.mouse.move(caixa.x + caixa.width * 0.18, y, { steps: 10 })
    for (let i = 0; i <= 60; i++) {
      await pagina.mouse.move(caixa.x + caixa.width * (0.18 + (0.62 * i) / 60), y, { steps: 1 })
      await sleep(40)
    }
  }
  await sleep(900)
  if (seco) await conferir(pagina, '02-grafico')

  // Abre o leque de aprovações (hover no baralho)
  const baralho = pagina.getByRole('heading', { name: 'Artes esperando o cliente' })
  await rolarPara(pagina, baralho, 300, 1300)
  await sleep(500)
  const cartaoBaralho = baralho.locator('xpath=ancestor::article[1]')
  const cb = await cartaoBaralho.boundingBox()
  marcar('painel:baralho', { cb })
  if (cb) {
    await pagina.mouse.move(cb.x + cb.width * 0.78, cb.y + cb.height * 0.55, { steps: 25 })
  }
  await sleep(2200)
  if (seco) await conferir(pagina, '03-baralho')
  await pagina.mouse.move(cb ? cb.x - 200 : 600, cb ? cb.y + cb.height * 0.5 : 600, { steps: 20 })
  marcar('painel:fila')
  await sleep(1600)
  if (seco) await conferir(pagina, '04-fila')
  return gravador
}

/* ---------------- Execução ---------------- */

const navegador = await chromium.launch({ executablePath: EXE, headless: true })
const opcoesCelular = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'pt-BR' }
const opcoesCaneca = { viewport: { width: 390, height: 620 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'pt-BR' }
const opcoesPainel = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, locale: 'pt-BR' }
const contexto = await navegador.newContext(passe === 'celular' ? opcoesCelular : passe === 'caneca' ? opcoesCaneca : opcoesPainel)
await blindarRede(contexto)
const pagina = await contexto.newPage()
await prepararPagina(pagina)
pagina.on('console', (m) => {
  if (m.type() === 'error') console.log('  [console.error]', m.text().slice(0, 200))
})

let gravador = null
try {
  console.log(`passe ${passe}${seco ? ' (seco)' : ''}`)
  if (passe === 'celular') gravador = await passeCelular(pagina)
  if (passe === 'caneca') gravador = await passeCaneca(pagina)
  if (passe === 'painel') gravador = await passePainel(pagina)
  await sleep(700)
} catch (erro) {
  console.error('FALHA:', erro.message)
  await pagina.screenshot({ path: path.join(SAIDA, `falha-${passe}.png`) }).catch(() => {})
  process.exitCode = 1
} finally {
  const quadros = gravador?.parar ? await gravador.parar() : []
  if (gravador?.stopMotion && process.exitCode !== 1) {
    const seq = gravador.stopMotion
    const linhas = ['ffconcat version 1.0']
    for (const q of seq) linhas.push(`file 'frames/${q.arquivo}'`, `duration ${q.dur.toFixed(4)}`)
    linhas.push(`file 'frames/${seq.at(-1).arquivo}'`)
    fs.writeFileSync(path.join(pastaPasse, 'lista.ffconcat'), linhas.join('\n'))
    const destino = path.join(SAIDA, `${passe}.mp4`)
    execFileSync(FFMPEG, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(pastaPasse, 'lista.ffconcat'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '10', '-g', '15', '-movflags', '+faststart', destino], { cwd: pastaPasse, stdio: 'inherit' })
    let t = 0
    const tempos = seq.map((q) => { const r = { rotulo: q.rotulo, t: +t.toFixed(3) }; t += q.dur; return r })
    fs.writeFileSync(path.join(SAIDA, `${passe}.sequencia.json`), JSON.stringify({ duracao: +t.toFixed(3), tempos }, null, 2))
    console.log(`stop-motion: ${destino} (${seq.length} quadros, ${t.toFixed(2)}s)`)
  }
  await contexto.close()
  await navegador.close()
  const t0 = quadros.length ? quadros[0].t : null
  t0Relogio = t0
  const marcasRel = marcas.map((m) => ({ ...m, t: t0 ? +(m.epoch - t0).toFixed(3) : null }))
  const meta = { passe, quadros: quadros.length, duracao: quadros.length ? +(quadros.at(-1).t - t0).toFixed(3) : 0, marcas: marcasRel, rede: registroRede }
  fs.writeFileSync(path.join(SAIDA, `${passe}.marcas.json`), JSON.stringify(meta, null, 2))
  const chegouNoBackend = registroRede.filter((r) => r.acao !== 'falsa' && r.acao !== 'abortada')
  console.log(`rede: ${registroRede.filter((r) => r.acao === 'falsa').length} respostas falsas, ${registroRede.filter((r) => r.acao === 'abortada').length} abortadas, ${chegouNoBackend.length} outras`)
  if (quadros.length && process.exitCode !== 1) {
    const arq = montarVideo(quadros, `${passe}.mp4`)
    console.log(`vídeo: ${arq} (${quadros.length} quadros, ${meta.duracao}s)`)
  }
}
