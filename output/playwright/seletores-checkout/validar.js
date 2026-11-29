// Seletores de cidade/bairro no checkout e filtro do painel, com a API simulada (nada é gravado).
// 1) Em frontend/ (no Git Bash, prefixe MSYS_NO_PATHCONV=1): VITE_API_URL=/api VITE_PROXY_TARGET=http://localhost:9 npx vite --port 5199 --strictPort
//    (proxy para uma porta morta: nada chega ao backend mesmo se uma rota escapar da simulação)
// 2) playwright-cli open --browser=msedge && playwright-cli run-code --filename=validar.js
async (page) => {
  const out = 'C:/Users/gabri/Desktop/past_developer/projects/layne_persnoalizados/output/playwright/seletores-checkout/'
  const base = 'http://localhost:5199'
  const res = { ok: 0, falhas: [], notas: [], erros: [] }

  const jp = ['Aeroclube', 'Água Fria', 'Altiplano', 'Alto do Céu', 'Alto do Mateus', 'Anatólia', 'Bairro das Indústrias', 'Bancários', 'Barra de Gramame', 'Bessa', 'Brisamar', 'Cabo Branco', 'Castelo Branco', 'Centro', 'Cidade dos Colibris', 'Costa do Sol', 'Costa e Silva', 'Cristo Redentor', 'Cruz das Armas', 'Cuiá', 'Distrito Industrial', 'Ernani Sátiro', 'Ernesto Geisel', 'Estados', 'Expedicionários', 'Funcionários', 'Gramame', 'Grotão', 'Ilha do Bispo', 'Ipês', 'Jaguaribe', 'Jardim Cidade Universitária', 'Jardim Oceania', 'Jardim São Paulo', 'Jardim Veneza', 'João Agripino', 'João Paulo II', 'José Américo', 'Manaíra', 'Mandacaru', 'Mangabeira', 'Miramar', 'Muçumagro', 'Mumbaba', 'Oitizeiro', 'Padre Zé', 'Paratibe', 'Pedro Gondim', 'Penha', 'Planalto Boa Esperança', 'Ponta do Seixas', 'Portal do Sol', 'Roger', 'São José', 'Tambaú', 'Tambauzinho', 'Tambiá', 'Torre', 'Treze de Maio', 'Trincheiras', 'Valentina', 'Varadouro', 'Varjão', 'Quadramares']
  const areas = [
    { cidade: 'Cabedelo', bairro: 'Camboinha', valor: '6.00' },
    { cidade: 'Cabedelo', bairro: 'Centro', valor: '5.00' },
    ...jp.map((bairro) => ({ cidade: 'João Pessoa', bairro, valor: bairro === 'Manaíra' ? '10.00' : '8.00' })),
  ]
  const pedido = (id, number, status, nome) => ({
    id, number, status, paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'ENTREGA', createdAt: new Date().toISOString(), notes: null, addressCity: 'Cabedelo', addressState: 'PB',
    customer: { id: 'c', name: nome, email: 'a@example.com', whatsapp: '(83) 99999-0000' }, items: [], payments: [], statusHistory: [],
  })
  const pedidos = [pedido('p1', 12, 'RECEBIDO', 'Ana Souza'), pedido('p2', 13, 'EM_PRODUCAO', 'Bia Lima')]

  let areaFalha = false
  const escritas = []
  async function simular(contexto) {
    await contexto.route('**/localhost:3000/**', (r) => r.abort())
    await contexto.route('**/viacep.com.br/**', (r) => {
      const cep = r.request().url().match(/ws\/(\d+)/)[1]
      const tabela = {
        58038000: { logradouro: 'Avenida João Maurício', bairro: 'Manaíra', localidade: 'João Pessoa', uf: 'PB' },
        58400000: { logradouro: 'Rua Central', bairro: 'Centro', localidade: 'Campina Grande', uf: 'PB' },
      }
      return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(tabela[cep] ?? { erro: true }) })
    })
    await contexto.route((u) => u.host === 'localhost:5199' && u.pathname.startsWith('/api/'), (r) => {
      const u = r.request().url()
      if (r.request().method() !== 'GET') escritas.push(`${r.request().method()} ${u}`)
      const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
      if (u.includes('area-entrega')) return areaFalha ? json({}, 500) : json(areas)
      if (u.includes('auth/me')) return json({ usuario: { email: 'teste@example.com' } })
      if (u.includes('contadores-menu')) return json({ producao: 1, estoque: 0 })
      if (/orders\/p\d/.test(u)) return json(pedidos[0])
      if (/\/orders(\?|$)/.test(u)) return json({ data: pedidos, meta: { total: 2 } })
      return json({ message: 'simulado' }, 404)
    })
  }

  const confere = (nome, condicao, detalhe = '') => {
    if (condicao) res.ok++
    else res.falhas.push(`${nome} ${detalhe}`)
  }
  const carrinho = [{ id: 'i1', produtoId: 'caneca-branca', corId: 'branco', unidades: 1, adicionadoEm: 1, personalizacao: null }]

  async function cenario(largura, altura, toque) {
    const contexto = await page.context().browser().newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: toque, locale: 'pt-BR' })
    await simular(contexto)
    const p = await contexto.newPage()
    p.setDefaultTimeout(6000)
    p.on('pageerror', (e) => res.erros.push(`${largura}: ${e.message}`))
    p.on('console', (m) => {
      if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) res.erros.push(`${largura}: ${m.text().slice(0, 200)}`)
    })
    const t = (nome, c, d) => confere(`@${largura} ${nome}`, c, d)
    const usar = (alvo) => (toque ? alvo.tap() : alvo.click())
    const cidade = p.locator('button[data-campo="cidade"]')
    const bairro = p.locator('button[data-campo="bairro"]')
    const lista = p.getByRole('listbox')
    const opcao = (nome) => p.getByRole('option', { name: nome, exact: true })
    const foco = () => p.evaluate(() => { const a = document.activeElement; return a.dataset.campo || a.textContent.trim() })
    const espera = (ms = 500) => p.waitForTimeout(ms)
    const fechada = () => lista.waitFor({ state: 'detached' })
    const centrar = async (alvo) => { await alvo.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await espera(300) }
    const rolagem = () => p.evaluate(() => Math.round(window.scrollY))
    /* O painel está inteiro na tela e por cima de tudo (nem cortado nem coberto)? */
    const painel = () => lista.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const cabecalho = document.querySelector('header').getBoundingClientRect()
      const pontos = [[r.left + 20, r.top + 10], [r.right - 20, r.top + 10], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 20, r.bottom - 10], [r.right - 20, r.bottom - 10]]
      return {
        dentro: r.left >= 0 && r.right <= innerWidth && r.top >= Math.max(0, cabecalho.bottom) - 1 && r.bottom <= innerHeight,
        visivel: pontos.every(([x, y]) => el.contains(document.elementFromPoint(x, y))),
        menor: Math.min(...[...el.children].map((c) => c.offsetHeight)),
        opcoes: el.children.length,
        marcadas: el.querySelectorAll('[aria-selected="true"]').length,
        overscroll: getComputedStyle(el).overscrollBehaviorY,
        caixa: [Math.round(r.top), Math.round(r.bottom), Math.round(r.width)],
      }
    })

    await p.goto(base + '/catalogo')
    await p.evaluate((c) => { localStorage.setItem('layne:carrinho:v1', JSON.stringify(c)); sessionStorage.clear() }, carrinho)
    await p.goto(base + '/carrinho')
    await espera(1200)
    await usar(p.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first())
    await espera(2300)
    await p.locator('input[value="ENTREGA"]').check()
    await espera(700)

    t('nome acessível vazio', (await cidade.getAttribute('aria-label')) === 'Cidade: Escolha a cidade', await cidade.getAttribute('aria-label'))
    t('bairro desabilitado sem cidade', (await bairro.isDisabled()) && (await bairro.innerText()) === 'Escolha a cidade primeiro')
    const medidas = await cidade.evaluate((b) => {
      const s = getComputedStyle(b)
      const form = b.closest('div[class*="endereco"]')
      return { h: b.offsetHeight, raio: s.borderRadius, w: b.offsetWidth, form: form.clientWidth - parseFloat(getComputedStyle(form).paddingLeft) * 2 }
    })
    t('visual suave', medidas.h === 44 && medidas.raio === '22px', JSON.stringify(medidas))
    t('largura do formulário', Math.abs(medidas.w - medidas.form) <= 1, JSON.stringify(medidas))

    /* Erro e foco no primeiro campo com problema */
    await p.locator('input[data-campo="nome"]').fill('Ana Souza')
    await p.locator('input[data-campo="whatsapp"]').fill('83999990000')
    await p.locator('input[data-campo="email"]').fill('ana@example.com')
    await p.locator('input[data-campo="cep"]').fill('58000000')
    await p.locator('input[data-campo="rua"]').fill('Rua A')
    await p.locator('input[data-campo="numero"]').fill('10')
    await espera()
    await usar(p.getByRole('button', { name: 'Finalizar pedido' }))
    await espera(900)
    t('foco no erro da cidade', (await foco()) === 'cidade', await foco())
    t('erro ligado ao gatilho', await cidade.evaluate((b) => b.getAttribute('aria-invalid') === 'true' && document.getElementById(b.getAttribute('aria-describedby'))?.textContent.includes('Escolha a cidade')))
    if (largura === 390) await p.screenshot({ path: `${out}erro-390.png` })

    /* Escolha por toque/clique */
    await centrar(cidade)
    let antes = await rolagem()
    await usar(cidade)
    await espera()
    let m = await painel()
    t('cidade: painel livre', m.dentro && m.visivel, JSON.stringify(m))
    t('placeholder não é opção', m.opcoes === 2 && m.marcadas === 0, JSON.stringify(m))
    t('nome da lista', (await lista.getAttribute('aria-label')) === 'Cidade')
    t('abrir não rola a página', (await rolagem()) === antes, `${antes}->${await rolagem()}`)
    await usar(opcao('João Pessoa'))
    await fechada()
    t('cidade escolhida', (await cidade.getAttribute('aria-label')) === 'Cidade: João Pessoa' && (await bairro.isEnabled()))
    t('erro da cidade sumiu', (await cidade.getAttribute('aria-invalid')) === null)

    await centrar(bairro)
    antes = await rolagem()
    await usar(bairro)
    await espera()
    m = await painel()
    t('bairro: painel livre', m.dentro && m.visivel, JSON.stringify(m))
    t('64 bairros', m.opcoes === 64, String(m.opcoes))
    t('opções >= 44px', !toque || m.menor >= 44, String(m.menor))
    t('overscroll contido', m.overscroll === 'contain')
    t('abrir bairro não rola', (await rolagem()) === antes, `${antes}->${await rolagem()}`)
    if (largura !== 1440 || !toque) await p.screenshot({ path: `${out}bairro-aberto-${largura}.png` })
    if (!toque) {
      const r = await lista.boundingBox()
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
      for (let i = 0; i < 12; i++) await p.mouse.wheel(0, 600)
      await espera()
      const fim = await lista.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 2)
      t('roda no fim da lista não arrasta a página', fim && (await rolagem()) === antes, `${fim} ${antes}->${await rolagem()}`)
    }
    await opcao('Bessa').scrollIntoViewIfNeeded()
    await usar(opcao('Bessa'))
    await fechada()
    t('bairro escolhido', (await bairro.getAttribute('aria-label')) === 'Bairro: Bessa', await bairro.getAttribute('aria-label'))
    const total = () => p.locator('form').innerText()
    t('frete entra no total', /R\$\s*8,00/.test(await total()) || /R\$\s*8,00/.test(await p.locator('aside[aria-label="Resumo do pedido"]').innerText()))

    /* Teclado e digitar para saltar */
    await bairro.focus()
    antes = await rolagem()
    await p.keyboard.press('ArrowDown')
    await espera()
    t('abre na opção escolhida', (await foco()) === 'Bessa', await foco())
    await p.keyboard.type('manai', { delay: 60 })
    await espera()
    t('type-ahead sem acento', (await foco()) === 'Manaíra', await foco())
    t('type-ahead não rola a página', (await rolagem()) === antes, `${antes}->${await rolagem()}`)
    t('opção ativa visível na lista', await p.evaluate(() => { const a = document.activeElement.getBoundingClientRect(); const l = document.activeElement.parentElement.getBoundingClientRect(); return a.top >= l.top - 1 && a.bottom <= l.bottom + 1 }))
    await p.keyboard.press('Enter')
    await fechada()
    t('Enter escolhe e devolve o foco', (await foco()) === 'bairro' && (await bairro.innerText()) === 'Manaíra', await foco())
    t('frete novo', /R\$\s*10,00/.test((await p.locator('body').innerText())))

    await espera(800)
    await p.keyboard.press('a') // gatilho fechado: abre já saltando
    await p.keyboard.type('gua', { delay: 60 })
    await espera()
    t('digitar no gatilho fechado', (await foco()) === 'Água Fria', await foco())
    await p.keyboard.press('Escape')
    await fechada()
    t('Esc mantém o valor', (await foco()) === 'bairro' && (await bairro.innerText()) === 'Manaíra')
    await espera(800)
    await p.keyboard.press('ArrowDown')
    await p.keyboard.type('cabo b', { delay: 60 })
    await espera()
    t('espaço dentro da busca', (await foco()) === 'Cabo Branco', await foco())
    await espera(800)
    await p.keyboard.press('t')
    const t1 = await foco()
    await espera(800)
    await p.keyboard.press('t')
    await espera(200)
    t('repetir letra percorre', t1 === 'Tambaú' && (await foco()) === 'Tambauzinho', `${t1} > ${await foco()}`)
    await p.keyboard.press('End')
    await p.keyboard.press('Home')
    await espera(800)
    await p.keyboard.press(' ')
    await fechada()
    t('Espaço escolhe', (await bairro.innerText()) === 'Aeroclube', await bairro.innerText())
    await p.keyboard.press('ArrowDown')
    await espera(200)
    await p.keyboard.press('Tab')
    await fechada()
    t('Tab fecha', (await lista.count()) === 0)

    /* Painel que não cabe embaixo abre para cima, sem passar sob o cabeçalho */
    await bairro.evaluate((e) => window.scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 24, behavior: 'instant' }))
    await espera(300)
    await usar(bairro)
    await espera()
    m = await painel()
    t('para cima: painel livre', m.dentro && m.visivel && m.caixa[0] < (await bairro.boundingBox()).y, JSON.stringify(m))
    await p.keyboard.press('Escape')
    await fechada()

    /* Trocar a cidade limpa o bairro */
    await centrar(cidade)
    await usar(cidade)
    await usar(opcao('Cabedelo'))
    await fechada()
    t('trocar cidade limpa bairro', (await bairro.getAttribute('aria-label')) === 'Bairro: Escolha o bairro', await bairro.getAttribute('aria-label'))
    await usar(p.getByRole('button', { name: 'Finalizar pedido' }))
    await espera(900)
    t('foco no erro do bairro', (await foco()) === 'bairro' && (await bairro.getAttribute('aria-invalid')) === 'true', await foco())

    /* CEP */
    await p.locator('input[data-campo="cep"]').fill('58038000')
    await espera(900)
    t('CEP preenche', (await cidade.innerText()) === 'João Pessoa' && (await bairro.innerText()) === 'Manaíra', `${await cidade.innerText()} / ${await bairro.innerText()}`)
    await p.locator('input[data-campo="cep"]').fill('58400000')
    await espera(900)
    t('fora da área', (await p.getByText('Entregamos só em Cabedelo e João Pessoa.').count()) >= 1 && (await cidade.getAttribute('aria-invalid')) === 'true' && (await bairro.isDisabled()))
    await usar(p.getByRole('button', { name: 'Finalizar pedido' }))
    await espera(900)
    res.notas.push(`@${largura} fora da área ao finalizar: foco em "${(await foco()).slice(0, 30)}"`)

    /* Falha ao carregar os bairros */
    if (largura === 390) {
      areaFalha = true
      await p.reload()
      await espera(1200)
      await usar(p.getByRole('button', { name: /confirmar/i }).filter({ visible: true }).first())
      await espera(2300)
      const entrega = p.locator('input[value="ENTREGA"]')
      if (!(await entrega.isChecked())) await entrega.check()
      const retry = p.getByRole('button', { name: 'Tentar de novo' })
      await retry.waitFor()
      t('erro de carregamento', (await cidade.isDisabled()) && (await bairro.isDisabled()))
      areaFalha = false
      await usar(retry)
      await espera(900)
      t('tentar de novo', (await cidade.isEnabled()) && (await retry.count()) === 0)
    }

    /* Filtro do painel */
    await p.goto(base + '/admin/pedidos')
    await espera(1500)
    const filtro = p.getByRole('button', { name: /filtrar por status/i })
    t('filtro: nome', (await filtro.getAttribute('aria-label')) === 'Filtrar por status: Todos', await filtro.getAttribute('aria-label'))
    await usar(filtro)
    await espera()
    const v = await filtro.evaluate((b) => {
      const s = getComputedStyle(b)
      const l = document.querySelector('[role="listbox"]')
      return { h: b.offsetHeight, raio: s.borderRadius, borda: s.borderTopColor, sombra: s.boxShadow, painel: getComputedStyle(l).borderTopWidth, marcada: l.querySelector('[aria-selected="true"]')?.textContent, overflow: document.documentElement.scrollWidth - innerWidth }
    })
    t('filtro: visual', v.h === 44 && v.raio === '22px' && v.sombra === 'none' && v.painel === '0px' && v.marcada === 'Todos' && v.overflow <= 0, JSON.stringify(v))
    res.notas.push(`@${largura} filtro aberto: ${JSON.stringify(v)}`)
    if (largura !== 320) await p.screenshot({ path: `${out}filtro-${largura}.png` })
    await usar(opcao('Em produção'))
    await espera()
    t('filtro: URL', p.url().includes('status=EM_PRODUCAO'), p.url())
    await filtro.focus()
    await p.keyboard.press('p')
    await p.keyboard.press('Enter')
    await espera()
    t('filtro: type-ahead', p.url().includes('status=PRONTO'), p.url())
    await usar(filtro)
    await usar(opcao('Todos'))
    await espera()
    t('filtro: Todos', !p.url().includes('status='), p.url())

    /* Ordenação do catálogo (usa o mesmo componente, sem a variante) */
    await p.goto(base + '/catalogo')
    await espera(1500)
    const ordem = p.locator('.ordem button[aria-haspopup="listbox"]').filter({ visible: true }).first()
    if (await ordem.count()) {
      await centrar(ordem)
      const antesTexto = await ordem.innerText()
      await usar(ordem)
      await espera()
      const nova = p.getByRole('option').nth(1)
      const nome = await nova.innerText()
      await usar(nova)
      await espera()
      t('ordenação', (await ordem.innerText()) === nome && nome !== antesTexto, `${antesTexto} > ${await ordem.innerText()}`)
    } else res.notas.push(`@${largura} ordenação não aparece direto no catálogo`)
    await contexto.close()
  }

  for (const [l, a, toque] of [[320, 640, true], [390, 844, true], [1440, 900, false]]) {
    try { await cenario(l, a, toque) } catch (e) { res.falhas.push(`@${l} interrompido: ${e.message.slice(0, 400)}`) }
  }
  res.notas.push(`requisições de escrita (todas simuladas): ${escritas.length}`)
  return res
}
