// Compra no fim do painel (sem barra fixa). API e R2 simulados: nada é gravado.
// Uso: playwright-cli open --browser=msedge && playwright-cli run-code --filename=output/playwright/barra-compra/validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/barra-compra/'
  const base = 'http://localhost:5173'
  const res = { telas: {}, erros: [] }
  let passo = ''
  let semArea = false
  page.on('pageerror', (e) => res.erros.push(`${passo}: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${passo}: ${m.text().slice(0, 200)}`)
  })
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route('**/api/**', (r) => {
    const u = r.request().url()
    const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (u.includes('rascunho-url')) return json({ chave: 'x', url: `${base}/r2-falso/x` })
    if (u.includes('area-entrega')) return json([])
    return json({ message: 'simulado' }, 404)
  })
  await page.route('**/r2-falso/**', async (r) => {
    await new Promise((ok) => setTimeout(ok, 900))
    await r.fulfill({ status: 200, body: '' })
  })
  // Só no teste: exibe os itens prontos.
  await page.route('**/mock/produtos.ts*', async (r) => {
    const resp = await r.fetch()
    await r.fulfill({ response: resp, body: (await resp.text()).replace('SOMENTE_PERSONALIZAVEIS = true', 'SOMENTE_PERSONALIZAVEIS = false') })
  })
  // Só no teste (quando ligado): produto personalizável sem área de impressão.
  await page.route('**/areasImpressao.ts*', async (r) => {
    const resp = await r.fetch()
    let body = await resp.text()
    if (semArea) body = body.replace(/(function areaDe\([^)]*\)\s*\{)/, '$1 return null;')
    await r.fulfill({ response: resp, body, headers: { ...resp.headers(), 'cache-control': 'no-store' } })
  })

  const compra = page.locator('[data-tour="compra"]')
  const adicionar = page.getByRole('button', { name: /^(Adicionar ·|Enviando arte)/ })
  const campo = page.locator('input[aria-label="Quantidade"]')
  const caixa = async (l) => {
    const b = await l.boundingBox()
    return b && { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
  }
  const medir = () =>
    page.evaluate(() => {
      const W = document.documentElement.clientWidth
      const cortados = [...document.querySelectorAll('[data-tour="compra"] button, [data-tour="compra"] input, [role="group"] button, [role="group"] input')]
        .filter((e) => e.getBoundingClientRect().width > 1 && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > W + 0.5))
        .map((e) => e.getAttribute('aria-label') || e.textContent || e.value)
      return {
        overflow: document.documentElement.scrollWidth - W,
        cortados,
        fixosNoRodape: [...document.querySelectorAll('body *')]
          .filter((e) => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height > 0 && e.querySelector('button, input')).length,
        setas: document.querySelectorAll('button[aria-label="Mostrar o verso"]').length,
      }
    })
  const foto = (nome) => page.screenshot({ path: `${out}${nome}.jpg`, type: 'jpeg', quality: 70 })
  const abrir = async (caminho) => {
    await page.goto(base + caminho)
    await page.waitForTimeout(1500)
  }
  async function etapa(nome, fn) {
    passo = nome
    try { res.telas[nome] = await fn() } catch (e) { res.erros.push(`${nome}: ${e.message.split('\n')[0]}`) }
  }

  for (const [largura, altura] of [[320, 640], [390, 844], [1440, 900]]) {
    await page.setViewportSize({ width: largura, height: altura })
    await abrir('/catalogo')
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })

    await etapa(`facil-${largura}`, async () => {
      await abrir('/produto/caneca-branca')
      const r = { passo1: await compra.count() }
      await page.getByRole('button', { name: 'Continuar' }).click()
      r.passo2 = await compra.count()
      await page.locator('input[placeholder="Ex.: Ana Clara"]').or(page.locator('input[type=file]')).first().waitFor()
      const nome = page.locator('input[placeholder="Ex.: Ana Clara"]')
      if (!(await nome.count())) {
        await page.getByRole('button', { name: 'Voltar' }).click()
        await page.locator('input[value="nome"]').check({ force: true })
        await page.getByRole('button', { name: 'Continuar' }).click()
      }
      await nome.fill('Layne')
      await page.getByRole('button', { name: 'Continuar' }).click()
      r.passo3 = await compra.count()
      r.continuar = await page.getByRole('button', { name: 'Continuar' }).count()
      await campo.fill('9998')
      await page.getByRole('button', { name: 'Aumentar quantidade' }).click()
      await campo.blur()
      r.valor = await campo.inputValue()
      r.maisDesabilitado = await page.getByRole('button', { name: 'Aumentar quantidade' }).isDisabled()
      r.botao = await adicionar.innerText()
      await compra.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(500)
      r.voltarCaixa = await caixa(page.getByRole('button', { name: 'Voltar' }).last())
      r.adicionarCaixa = await caixa(adicionar)
      Object.assign(r, await medir())
      await foto(`facil-ultimo-${largura}`)
      await page.getByRole('button', { name: 'Voltar' }).last().click()
      r.aposVoltar = await compra.count()
      await page.getByRole('button', { name: 'Continuar' }).click()
      r.valorMantido = await campo.inputValue()
      await adicionar.click()
      await page.waitForTimeout(250)
      r.enviando = { texto: await adicionar.innerText(), desabilitado: await adicionar.isDisabled() }
      await page.getByRole('button', { name: /ver sacola/i }).waitFor({ timeout: 15000 })
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(600)
      const aviso = page.locator('[class*="regiao"] > div').last()
      r.aviso = await caixa(aviso)
      r.adicionarNoFim = await caixa(adicionar)
      r.folgaAvisoBase = altura - r.aviso.y - r.aviso.h
      r.avisoCobreAdicionar = r.aviso.y < r.adicionarNoFim.y + r.adicionarNoFim.h && r.aviso.x < r.adicionarNoFim.x + r.adicionarNoFim.w
      r.selo = await page.locator('button[aria-label^="Carrinho,"]').first().evaluate((e) => [e.getAttribute('aria-label'), e.innerText.trim()])
      await foto(`aviso-${largura}`)
      return r
    })

    await etapa(`livre-tour-${largura}`, async () => {
      await abrir('/produto/caneca-branca?modo=livre')
      const r = { compras: await compra.count() }
      r.ultimoDoPainel = await compra.evaluate((e) => e.parentElement.lastElementChild === e)
      await campo.fill('9999')
      await campo.blur()
      Object.assign(r, await medir())
      await page.getByRole('button', { name: 'Ver tutorial' }).click()
      const dialogo = page.getByRole('dialog')
      for (let i = 0; i < 15 && (await dialogo.getByRole('button', { name: 'Próximo' }).count()); i++) {
        await dialogo.getByRole('button', { name: 'Próximo' }).click()
        await page.waitForTimeout(350)
      }
      await page.waitForTimeout(1300)
      r.titulo = await dialogo.locator('h2').innerText()
      r.alvo = await caixa(compra)
      r.destaque = await caixa(page.locator('[class*="destaque"]').first())
      r.balao = await caixa(dialogo)
      r.seta = await dialogo.getAttribute('data-seta')
      r.alvoNaTela = r.alvo.y >= 0 && r.alvo.y + r.alvo.h <= altura
      r.balaoCobreAlvo = r.balao.y < r.alvo.y + r.alvo.h && r.balao.y + r.balao.h > r.alvo.y && r.balao.x < r.alvo.x + r.alvo.w && r.balao.x + r.balao.w > r.alvo.x
      // O que está desenhado no centro do botão (ignorando o tour): detecta a prévia presa por cima.
      r.alvoEncoberto = await adicionar.evaluate((b) => {
        const c = b.getBoundingClientRect()
        const pilha = document.elementsFromPoint(c.x + c.width / 2, c.y + c.height / 2).filter((e) => !e.closest('[class*="raiz"], [role="dialog"]'))
        return pilha[0] !== b
      })
      await foto(`livre-tour-${largura}`)
      await dialogo.getByRole('button', { name: 'Concluir' }).click()
      return r
    })

    await etapa(`pronto-${largura}`, async () => {
      await page.evaluate(() => localStorage.clear())
      await abrir('/produto/capinha-silicone')
      const r = {}
      await adicionar.click()
      await page.waitForTimeout(700)
      r.erroVariacao = await page.getByRole('alert').filter({ hasText: 'para continuar' }).count()
      await page.locator('input[name="variacao-produto"]').first().check({ force: true })
      await campo.fill('9999')
      await campo.blur()
      r.maisDesabilitado = await page.getByRole('button', { name: 'Aumentar quantidade' }).isDisabled()
      r.botao = await adicionar.innerText()
      await campo.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(500)
      r.posicao = await adicionar.evaluate((e) => getComputedStyle(e.parentElement).position)
      r.adicionarCaixa = await caixa(adicionar)
      Object.assign(r, await medir())
      await adicionar.click()
      await page.waitForTimeout(700)
      r.aviso = await caixa(page.locator('[class*="regiao"] > div').last())
      r.selo = await page.locator('button[aria-label^="Carrinho,"]').first().evaluate((e) => [e.getAttribute('aria-label'), e.innerText.trim()])
      await foto(`pronto-${largura}`)
      return r
    })

    await etapa(`sem-faixa-${largura}`, async () => {
      semArea = true
      try {
        await abrir('/produto/caneca-branca')
        await page.reload()
        await page.waitForTimeout(1500)
        const r = {
          mensagem: await page.getByText('vendido sem personalização').count(),
          compras: await compra.count(),
          ...(await medir()),
        }
        return r
      } finally {
        semArea = false
      }
    })
  }
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  return res
}
