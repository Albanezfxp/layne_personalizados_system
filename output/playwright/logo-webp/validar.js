// Screenshots do logo onde ele aparece, com a API simulada (nada é gravado no banco).
// Uso: playwright-cli -s=logo open --browser=msedge && playwright-cli -s=logo run-code --filename=validar.js
// Os arquivos levam o prefixo do formato carregado (png- ou webp-), para comparar antes e depois.
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/logo-webp/'
  const base = 'http://localhost:5173'
  const res = { telas: [], erros: [] }
  const telas = [
    ['catalogo', '/catalogo'], ['produto', '/produto/caneca-branca'], ['produto-pronto', '/produto/carregador-turbo-20w'],
    ['sacola', '/carrinho'], ['pedido', '/pedido/abc'], ['nao-encontrado', '/nao-existe'],
  ]
  for (const [largura, altura, dpr] of [[390, 844, 3], [1440, 900, 2]]) {
    const ctx = await page.context().browser().newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: dpr, reducedMotion: 'reduce' })
    await ctx.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"simulado"}' }))
    const p = await ctx.newPage()
    let tela = ''
    p.on('pageerror', (e) => res.erros.push(`${tela}: ${e.message}`))
    for (const [nome, caminho] of telas) {
      tela = `${nome}@${largura}`
      try {
        await p.goto(base + caminho, { waitUntil: 'domcontentloaded', timeout: 90000 })
        await p.waitForTimeout(800)
        await p.locator('svg[role="img"][aria-label="Layne Personalizados"]').first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {})
        await p.waitForTimeout(1200)
        const logos = p.locator('svg[role="img"][aria-label="Layne Personalizados"]')
        const n = await logos.count()
        if (!n) { res.telas.push({ tela, logos: 0 }); continue }
        for (let i = 0; i < n; i++) {
          const logo = logos.nth(i)
          if (!(await logo.isVisible())) continue
          await logo.scrollIntoViewIfNeeded()
          await p.waitForTimeout(500)
          const info = await logo.evaluate(async (el) => {
            const href = el.querySelector('image').getAttribute('href')
            const img = new Image()
            img.src = href
            await img.decode()
            const c = el.getBoundingClientRect()
            return { href: href.split('?')[0], natural: `${img.naturalWidth}x${img.naturalHeight}`, caixa: `${Math.round(c.width)}x${Math.round(c.height)}` }
          })
          const formato = info.href.endsWith('.webp') ? 'webp' : 'png'
          await logo.screenshot({ path: `${out}${formato}-${nome}-${largura}-logo${i}.png` })
          res.telas.push({ tela, i, dpr, ...info })
        }
        if (['catalogo', 'produto', 'produto-pronto', 'nao-encontrado'].includes(nome)) {
          await p.evaluate(() => window.scrollTo(0, 0))
          await p.waitForTimeout(500)
          const formato = res.telas.at(-1).href.endsWith('.webp') ? 'webp' : 'png'
          await p.screenshot({ path: `${out}${formato}-tela-${nome}-${largura}.png` })
        }
      } catch (e) { res.erros.push(`${tela}: ${e.message.split('\n')[0]}`) }
    }
    await ctx.close()
  }
  return res
}
