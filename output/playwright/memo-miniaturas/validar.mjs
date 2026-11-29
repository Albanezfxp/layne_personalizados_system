// Aparência e comportamento iguais antes e depois da memorização, no painel e na loja.
// Uso: PLAYWRIGHT_DIR=<pacote playwright> ANTES=<url> DEPOIS=<url> node validar.mjs   (servidores de dev)
// Para cada passo compara o HTML de todos os SVGs e imagens (inclui ids dos gradientes) e os pixels
// da tela inteira; confere ids repetidos e `url(#...)` sem destino; e conta renderizações de ProdutoArte.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simularApi, visaoGeral } from './dados.mjs'
import { gancho } from './gancho.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const alvos = { antes: process.env.ANTES, depois: process.env.DEPOIS }
const aqui = fileURLToPath(new URL('.', import.meta.url))
// CONTROLE=1: as duas URLs são a mesma variante (mede a variação natural das telas) e nada de PNG é gravado.
const CONTROLE = Boolean(process.env.CONTROLE)
const browser = await chromium.launch({ channel: 'msedge' })
const res = { passos: [], falhas: [], erros: { antes: [], depois: [] } }

/** Período "Hoje" com outros produtos, cores e ordem: o painel memorizado precisa redesenhar. */
function visaoDeHoje() {
  const v = visaoGeral()
  const trocas = [
    { productName: 'Caixa para presente', variantName: 'Kraft' }, // item pronto: FotoSimulada
    { productName: 'Carregador turbo USB-C 20 W', variantName: 'Preto / Sem cabo' },
    { productName: 'Caneca com alça e interior de cor', variantName: 'Azul' },
    { productName: 'Caneca com alça e interior de cor', variantName: 'Verde' },
    { productName: 'Chaveiro de acrílico', variantName: null },
    { productName: 'Caneca mágica', variantName: 'Preto' },
  ]
  let i = 0
  v.fila = v.fila.map((p) => (p.previewId ? p : { ...p, primeiroItem: trocas[i++] }))
  // O 1º pedido passa de "com arte" para "sem arte", e o 2º o contrário.
  v.fila[0] = { ...v.fila[0], previewId: null, primeiroItem: { productName: 'Copo térmico', variantName: 'Branco' } }
  v.fila[1] = { ...v.fila[1], previewId: 'prev-novo' }
  v.maisVendidos = [...v.maisVendidos].reverse()
  v.maisVendidos[0] = { ...v.maisVendidos[0], nome: 'Caneca casal' }
  return v
}

const carrinho = ['caneca-glitter', 'caneca-magica'].map((produtoId, i) => ({
  id: `i${i}`, produtoId, corId: produtoId === 'caneca-magica' ? 'preto' : 'branco', unidades: 1, adicionadoEm: i + 1, personalizacao: null,
}))

async function abrir(rotulo, largura) {
  const contexto = await browser.newContext({ viewport: { width: largura, height: largura < 800 ? 844 : 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1 })
  await contexto.addInitScript(gancho)
  await contexto.addInitScript((itens) => {
    if (!sessionStorage.getItem('semente')) {
      localStorage.setItem('layne:carrinho:v1', JSON.stringify(itens))
      sessionStorage.setItem('semente', '1')
    }
  }, carrinho)
  const page = await contexto.newPage()
  // Data fixa: os textos de data e "há x minutos" saem iguais nas duas variantes.
  await page.clock.setFixedTime(new Date('2026-11-28T15:00:00-03:00'))
  page.on('pageerror', (e) => res.erros[rotulo].push(e.message))
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/Failed to load resource|Reduced Motion/.test(m.text()))
      res.erros[rotulo].push(`[${m.type()}] ${m.text().slice(0, 300)}`)
  })
  await simularApi(page)
  await page.route((u) => u.pathname === '/api/dashboard/lote' && u.searchParams.get('periodo') === 'hoje', (r) => {
    const partes = r.request().url()
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ visaoGeral: visaoDeHoje(), contadoresMenu: { producao: 14, estoque: 0 }, ...(partes.includes('vendas-recentes') && { vendasRecentes: [] }) }),
    })
  })
  return { page, contexto }
}

async function assentar(page) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.locator('h1, h2').first().waitFor({ state: 'attached', timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
}

/** Rola a página inteira (e a fila) para carregar o que só aparece na tela, e volta ao topo. */
async function percorrer(page) {
  const altura = await page.evaluate(() => document.documentElement.scrollHeight)
  for (let y = 0; y <= altura; y += 400) {
    await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y)
    await page.waitForTimeout(60)
  }
  for (const linha of await page.locator('tbody > tr').all()) await linha.scrollIntoViewIfNeeded()
  await page.evaluate(() => {
    document.querySelectorAll('.rolagem').forEach((e) => (e.scrollTop = 0))
    scrollTo({ top: 0, behavior: 'instant' })
  })
  await page.waitForTimeout(700)
}

const fotografar = (page) =>
  page.evaluate(() => {
    const desenhos = [...document.querySelectorAll('svg, img')].map((e) => e.outerHTML)
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
    const repetidos = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
    const orfas = []
    for (const e of document.querySelectorAll('svg *'))
      for (const a of ['fill', 'stroke', 'clip-path']) {
        const alvo = e.getAttribute(a)?.match(/^url\(#(.+)\)$/)?.[1]
        if (alvo && !document.getElementById(alvo)) orfas.push(alvo)
      }
    return { desenhos, repetidos, orfas }
  })

async function compararPixels(a, b) {
  const page = await browser.newPage()
  const r = await page.evaluate(
    async ([x, y]) => {
      const carregar = async (s) => createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob())
      const [i, j] = await Promise.all([carregar(x), carregar(y)])
      if (i.width !== j.width || i.height !== j.height) return { tamanhos: [i.width, i.height, j.width, j.height], diferentes: -1 }
      const dados = (img) => {
        const c = new OffscreenCanvas(img.width, img.height).getContext('2d')
        c.drawImage(img, 0, 0)
        return c.getImageData(0, 0, img.width, img.height).data
      }
      const [p, q] = [dados(i), dados(j)]
      let diferentes = 0
      for (let k = 0; k < p.length; k += 4)
        if (p[k] !== q[k] || p[k + 1] !== q[k + 1] || p[k + 2] !== q[k + 2]) diferentes++
      return { diferentes, total: p.length / 4 }
    },
    [a.toString('base64'), b.toString('base64')],
  )
  await page.close()
  return r
}

const artes = async (page) => {
  const m = await page.evaluate(() => window.__medida())
  const c = m.componentes.ProdutoArte
  return { montagens: c?.montagens ?? 0, atualizacoes: c?.atualizacoes ?? 0, reactMs: Math.round(m.totalMs) }
}

/** Cada roteiro devolve passos nomeados; `passo(nome)` fotografa a tela naquele ponto. */
const ROTEIROS = {
  async painel(page, base, passo) {
    await page.goto(`${base}/admin`)
    await assentar(page)
    await percorrer(page)
    await passo('visao-geral')
    await page.getByRole('button', { name: 'Hoje', exact: true }).click()
    await page.getByText('Caneca casal').first().waitFor()
    await page.waitForTimeout(800)
    await percorrer(page)
    await passo('periodo-hoje-dados-novos')
    await page.getByRole('button', { name: '7 dias', exact: true }).click()
    await page.getByText('Caneca casal').first().waitFor({ state: 'detached' })
    await page.waitForTimeout(800)
    await percorrer(page)
    await passo('periodo-7-dias-volta')
    await page.evaluate(() => { history.pushState({}, '', '/admin/producao?pedido=p1'); dispatchEvent(new PopStateEvent('popstate')) })
    await page.getByRole('img', { name: /sem personalização/ }).waitFor()
    await page.waitForTimeout(800)
    await passo('ficha-sem-personalizacao')
  },
  async catalogo(page, base, passo) {
    await page.goto(`${base}/catalogo`)
    await assentar(page)
    await percorrer(page)
    await passo('catalogo')
    const grupo = page.getByRole('radiogroup', { name: /alça e interior de cor/i }).or(page.getByRole('group', { name: /alça e interior de cor/i })).first()
    await grupo.scrollIntoViewIfNeeded()
    await grupo.locator('label').nth(2).click()
    await page.waitForTimeout(500)
    await percorrer(page)
    await passo('catalogo-cor-trocada')
    await page.locator('#busca-catalogo').fill('copo')
    await page.waitForTimeout(800)
    await percorrer(page)
    await passo('catalogo-busca')
    await page.locator('#busca-catalogo').fill('zzzzz')
    await page.waitForTimeout(800)
    await percorrer(page)
    await passo('sem-resultados')
  },
  async produtos(page, base, passo) {
    for (const id of ['copo-termico', 'garrafa-termica-glitter', 'azulejo-10x30', 'caneca-glitter', 'caneca-alca-interior-cor']) {
      await page.goto(`${base}/produto/${id}`)
      await assentar(page)
      const fechar = page.getByRole('button', { name: /^(Pular|Fechar)/ }).filter({ visible: true })
      if (await fechar.count()) await fechar.first().click()
      await page.waitForTimeout(1500)
      await passo(`produto-${id}`)
      const cores = page.locator('input[name="cor-produto"]')
      if ((await cores.count()) > 1) {
        await page.locator('label:has(input[name="cor-produto"])').filter({ visible: true }).nth(1).click()
        await page.waitForTimeout(800)
        await passo(`produto-${id}-outra-cor`)
      }
      const verso = page.getByRole('button', { name: 'Verso', exact: true }).filter({ visible: true })
      if (await verso.count()) {
        await verso.first().click()
        await page.waitForTimeout(1500)
        await passo(`produto-${id}-verso`)
      }
    }
  },
  async sacola(page, base, passo) {
    await page.goto(`${base}/carrinho`)
    await assentar(page)
    await passo('carrinho-sem-miniatura')
    await page.goto(`${base}/nao-existe`)
    await assentar(page)
    await passo('nao-encontrada')
  },
}

for (const largura of [1440, 390]) {
  for (const [nome, roteiro] of Object.entries(ROTEIROS)) {
    const colhido = {}
    for (const [rotulo, base] of Object.entries(alvos)) {
      const { page, contexto } = await abrir(rotulo, largura)
      colhido[rotulo] = {}
      const passo = async (p) => {
        const render = await artes(page)
        const foto = await fotografar(page)
        const png = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide' })
        colhido[rotulo][p] = { ...foto, png, render }
        await page.evaluate(() => window.__medida())
      }
      try {
        await roteiro(page, base, passo)
      } catch (e) {
        res.falhas.push(`${rotulo} ${nome}@${largura}: ${e.message.split('\n').slice(0, 3).join(' | ')}`)
      }
      await contexto.close()
    }
    for (const [p, a] of Object.entries(colhido.antes)) {
      const d = colhido.depois[p]
      if (!d) {
        res.falhas.push(`${p}@${largura}: sem resultado "depois"`)
        continue
      }
      const pixels = await compararPixels(a.png, d.png)
      const mesmoDom = JSON.stringify(a.desenhos) === JSON.stringify(d.desenhos)
      const linha = { passo: `${p}@${largura}`, desenhos: d.desenhos.length, mesmoDom, pixelsDiferentes: pixels.diferentes, tamanhos: pixels.tamanhos, idsRepetidos: { antes: a.repetidos.length, depois: d.repetidos.length }, urlsSemDestino: { antes: a.orfas.length, depois: d.orfas.length }, produtoArte: { antes: a.render, depois: d.render } }
      res.passos.push(linha)
      if (!CONTROLE) writeFileSync(`${aqui}${p}-${largura}.png`, d.png)
      if (!CONTROLE && (pixels.diferentes !== 0 || !mesmoDom)) writeFileSync(`${aqui}${p}-${largura}-antes.png`, a.png)
      console.error(`${linha.passo}: dom ${mesmoDom ? 'igual' : 'DIFERENTE'}, pixels ${pixels.diferentes}, ProdutoArte ${a.render.atualizacoes} -> ${d.render.atualizacoes} atualizações`)
    }
  }
}
await browser.close()
res.erros = { antes: [...new Set(res.erros.antes)], depois: [...new Set(res.erros.depois)] }
writeFileSync(`${aqui}resultado-${CONTROLE ? 'controle' : 'validacao'}.json`, JSON.stringify(res, null, 2))
console.log(JSON.stringify({ falhas: res.falhas, erros: res.erros }, null, 2))
