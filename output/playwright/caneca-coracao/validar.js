// Alça de coração deitada: prévia (vários ângulos) e card do catálogo. API simulada (nada grava no banco).
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/caneca-coracao/'
  const base = 'http://localhost:5173'
  const erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.unroute('**/api/**').catch(() => {})
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"message":"simulado"}' }))

  const medidas = []
  // Ângulos (a tecla ← soma 15°): 0 frente, 30, 60, 75, 90 perfil, 120, 150, 180 verso, 270, 330.
  const angulos = [0, 30, 60, 75, 90, 120, 150, 180, 270, 330]
  for (const largura of [320, 390, 1440]) {
    await page.setViewportSize({ width: largura, height: largura < 800 ? 800 : 900 })
    await page.goto(`${base}/produto/caneca-alca-coracao`, { waitUntil: 'networkidle' })
    const palco = page.locator('[role="slider"][aria-label="Girar a prévia do produto"]').first()
    await palco.waitFor()
    await palco.scrollIntoViewIfNeeded()
    const quadros = []
    for (const g of angulos) {
      await palco.focus()
      await page.keyboard.press('Home')
      for (let i = 0; i < g / 15; i += 1) await page.keyboard.press('ArrowLeft')
      await page.waitForTimeout(250)
      const caixa = await palco.boundingBox()
      const pagina = await page.evaluate(() => document.documentElement.scrollWidth)
      medidas.push({ largura, g, valor: await palco.getAttribute('aria-valuenow'), palco: caixa && Math.round(caixa.x + caixa.width), pagina })
      const arquivo = `${out}tmp-${largura}-${g}.png`
      await palco.screenshot({ path: arquivo })
      quadros.push(arquivo)
    }
  }

  for (const largura of [390, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 })
    await page.goto(`${base}/catalogo`, { waitUntil: 'networkidle' })
    await page.goto(`${base}/catalogo?busca=cora%C3%A7%C3%A3o`, { waitUntil: 'networkidle' }); const card = page.locator('li', { hasText: 'Caneca com alça de coração' }).last()
    await card.scrollIntoViewIfNeeded()
    await card.screenshot({ path: `${out}catalogo-${largura}.png` })
  }
  return JSON.stringify({ erros, medidas })
}
