// Mede, quadro a quadro, o que aparece e some na ida sacola -> checkout, e onde a gota cai.
async (page) => {
  const base = 'http://localhost:5173'
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }))
  const ids = ['copo-termico', 'caneca-shop-termica', 'garrafa-termica-glitter', 'caixa-presente', 'capinha-silicone']
  const res = []
  for (const [largura, itens, movimento] of [[390, 2, 'no-preference'], [390, 5, 'no-preference'], [1440, 2, 'no-preference'], [1440, 5, 'no-preference'], [390, 2, 'reduce']]) {
    await page.emulateMedia({ reducedMotion: movimento })
    await page.setViewportSize({ width: largura, height: largura < 800 ? 844 : 900 })
    await page.goto(base + '/catalogo')
    const carrinho = ids.slice(0, itens).map((produtoId, n) => ({ id: 'i' + n, produtoId, corId: 'branco', unidades: 1, adicionadoEm: n, personalizacao: null }))
    await page.evaluate((c) => { localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)); sessionStorage.clear() }, carrinho)
    await page.goto(base + '/carrinho')
    await page.waitForTimeout(1500)
    for (let volta = 1; volta <= 2; volta++) {
      const r = await page.evaluate(() => new Promise((fim) => {
        const botao = [...document.querySelectorAll('button')].find((b) => /confirmar/i.test(b.textContent) && b.offsetParent !== null && b.getBoundingClientRect().height > 0)
        const op = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o }
        const maximo = new Map()
        const sumicos = []
        const gota = []
        let montagens = 0
        let ultima = null
        const t0 = performance.now()
        botao.click()
        const passo = () => {
          const t = Math.round(performance.now() - t0)
          const raiz = document.querySelector('[class*="_etapas_"]')
          if (raiz !== ultima) { ultima = raiz; if (raiz) montagens++ }
          document.querySelectorAll('[class*="_conteudo_"],[class*="_marcador"],[class*="_faixa_"],[class*="_miniLista_"] li,[class*="_pilhaItem_"]').forEach((el, i) => {
            const o = op(el)
            const m = maximo.get(el) ?? 0
            if (m - o > 0.15) sumicos.push(`${t}ms ${el.className.slice(0, 30)} ${m.toFixed(2)}->${o.toFixed(2)}`)
            maximo.set(el, Math.max(m, o))
          })
          const g = document.querySelector('[class*="_gota_"]')
          if (g && op(g) > 0.1) {
            const caixa = g.getBoundingClientRect()
            const alvo = raiz.getBoundingClientRect()
            gota.push({ t, op: +op(g).toFixed(2), y: Math.round(caixa.top), topoDasEtapas: Math.round(alvo.top) })
          }
          if (t < 3200) requestAnimationFrame(passo)
          else fim({ montagens, sumicos: sumicos.slice(0, 8), quadrosGota: gota.length, gota: gota.filter((_, i) => i % 4 === 0 || i === gota.length - 1) })
        }
        requestAnimationFrame(passo)
      }))
      res.push({ largura, itens, movimento, volta, ...r })
      await page.getByRole('button', { name: 'Editar sacola' }).click()
      await page.waitForTimeout(1200)
    }
  }
  await page.emulateMedia({ reducedMotion: null })
  return res
}
