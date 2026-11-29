// Quantidade com 4 dígitos (9999), API simulada: nada é gravado no banco.
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/quantidade-4-digitos/'
  const base = 'http://localhost:5173'
  const res = { telas: [], erros: [] }
  page.on('pageerror', (e) => res.erros.push(e.message))
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('area-entrega')) return json([{ cidade: 'João Pessoa', bairro: 'Manaíra', valor: '10.00' }])
    return json({ message: 'simulado' }, 404)
  })
  // Só no teste: exibe os itens prontos para validar a página deles.
  await page.route('**/mock/produtos.ts*', async (r) => {
    const resp = await r.fetch()
    const body = (await resp.text()).replace('SOMENTE_PERSONALIZAVEIS = true', 'SOMENTE_PERSONALIZAVEIS = false')
    await r.fulfill({ response: resp, body })
  })

  const medir = () => page.evaluate(() => {
    const W = document.documentElement.clientWidth
    const fora = []
    const cortados = []
    for (const el of document.querySelectorAll('button, main input, [data-tour="compra"] *, [role="group"] *, aside *, li p, li span')) {
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2 || el.closest('svg, [inert], .sr-only')) continue
      const nome = `${el.tagName} ${(el.getAttribute('aria-label') || el.value || el.textContent).trim().slice(0, 30)}`
      let rola = false
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) rola = true
      if (!rola && (r.right > W + 0.5 || r.left < -0.5)) fora.push(`${nome} [${Math.round(r.left)}..${Math.round(r.right)}]`)
      if (el.matches('input:not([type=radio]):not([type=checkbox]), button') && el.scrollWidth > el.clientWidth + 1) cortados.push(`${nome} ${el.scrollWidth}>${el.clientWidth}`)
    }
    const qtd = [...document.querySelectorAll('input[inputmode="numeric"][aria-label^="Quantidade"]')].map((i) => `${i.value} ${i.scrollWidth}/${i.clientWidth}`)
    return { overflow: document.documentElement.scrollWidth - W, qtd, fora: [...new Set(fora)].slice(0, 12), cortados: [...new Set(cortados)].slice(0, 8) }
  })
  const anotar = async (nome, largura, extra = {}) => {
    res.telas.push({ nome, largura, ...extra, ...(await medir()) })
    await page.screenshot({ path: `${out}${nome}-${largura}.png` })
  }

  const item = (id, produtoId, corId, variacao = null) => ({ id, produtoId, corId, unidades: 9999, variacao, adicionadoEm: 1, personalizacao: null })
  for (const largura of [320, 390, 1440]) {
    await page.setViewportSize({ width: largura, height: largura < 800 ? 720 : 900 })
    for (const [nome, caminho] of [['personalizado', '/produto/garrafa-termica-glitter?modo=livre'], ['pronto', '/produto/carregador-duplo-35w']]) {
      await page.goto(base + caminho)
      await page.waitForTimeout(1800)
      const pular = page.getByRole('button', { name: /pular|fechar tutorial/i }).filter({ visible: true })
      if (await pular.count()) await pular.first().click()
      const campo = page.locator('input[aria-label="Quantidade"]')
      await campo.fill('12345')
      const digitado = await campo.inputValue()
      await campo.fill('9998')
      await page.getByRole('button', { name: 'Aumentar quantidade' }).press('Enter')
      await campo.blur()
      const maisDesabilitado = await page.getByRole('button', { name: 'Aumentar quantidade' }).isDisabled()
      await page.waitForTimeout(500)
      await campo.scrollIntoViewIfNeeded()
      await anotar(nome, largura, { digitado, final: await campo.inputValue(), maisDesabilitado, botao: await page.getByRole('button', { name: /^Adicionar ·/ }).innerText() })
    }
    await page.evaluate((c) => localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)), [item('a', 'garrafa-termica-glitter', 'branco'), item('b', 'caneca-branca', 'branco')])
    await page.goto(base + '/carrinho')
    await page.waitForTimeout(1800)
    await anotar('sacola', largura)
    await page.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first().click()
    await page.waitForTimeout(2200)
    await page.locator('aside[aria-label="Resumo do pedido"]').evaluate((e) => e.scrollIntoView())
    await page.waitForTimeout(500)
    await anotar('checkout', largura)
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
  }
  return JSON.stringify(res)
}
