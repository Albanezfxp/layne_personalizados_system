// Dados anteriores no painel (mostrar na hora e atualizar por trás), com a API simulada:
// nada chega ao backend nem ao banco. Dev server em BASE (padrão :5173).
// Uso: PLAYWRIGHT_DIR=<pasta do pacote playwright> node validar.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const base = process.env.BASE || 'http://localhost:5173'
const IMAGEM =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='

const novoPedido = (n, cliente, status) => ({ id: `p${n}`, number: 1000 + n, cliente, status })
const api = {
  logado: false,
  expirada: false,
  falhar: false,
  falharPatch: false,
  /** Trecho do caminho cujas respostas ficam presas (montadas com o estado de quando saíram). */
  segurar: null,
  presas: [],
  chamadas: [],
  pedidos: [],
}
const reiniciar = () =>
  (api.pedidos = [novoPedido(1, 'Cliente Um', 'RECEBIDO'), novoPedido(2, 'Cliente Dois', 'PRONTO')])
reiniciar()

const resumo = (p) => ({
  id: p.id,
  number: p.number,
  status: p.status,
  paymentStatus: 'PAGO',
  total: '50.00',
  deliveryType: 'RETIRADA',
  createdAt: new Date(Date.now() - p.number * 1000).toISOString(),
  customer: { id: `c${p.id}`, name: p.cliente },
})
const detalhe = (p) => ({
  ...resumo(p),
  subtotal: '50.00',
  shippingFee: '0.00',
  notes: null,
  customer: { id: `c${p.id}`, name: p.cliente, email: 'x@example.com', whatsapp: '(83) 90000-0000' },
  items: [
    {
      id: `item-${p.id}`,
      productName: 'Caneca branca',
      variantName: null,
      unitPrice: '50.00',
      quantity: 1,
      totalPrice: '50.00',
      customization: null,
    },
  ],
  payments: [{ id: 'pg', method: 'PIX', status: 'PAGO' }],
  statusHistory: [],
})
const fila = () =>
  api.pedidos
    .filter((p) => p.status !== 'ENTREGUE')
    .map((p) => ({
      id: p.id,
      numero: `#LAY-${p.number}`,
      cliente: p.cliente,
      produto: 'Caneca branca',
      quantidade: 1,
      entrega: 'RETIRADA',
      status: p.status,
      prazo: null,
      previewId: `arte-${p.id}`,
      previewUrl: IMAGEM,
      previewExpiraEm: new Date(Date.now() + 600000).toISOString(),
      previewValidaPorSegundos: 600,
    }))
const visaoGeral = (periodo) => ({
  indicadores: [
    {
      id: 'pedidos',
      rotulo: `Pedidos ${periodo}`,
      valor: api.pedidos.length,
      formato: 'numero',
      apoio: `em produção: ${api.pedidos.filter((p) => p.status === 'EM_PRODUCAO').length}`,
      icone: 'pedidos',
      tom: 'rosa',
    },
  ],
  vendas: {
    titulo: 'Vendas',
    descricao: 'Período',
    pontos: [
      { rotuloEixo: '1', rotuloDica: 'Um', valorCentavos: 100, pedidos: 1 },
      { rotuloEixo: '2', rotuloDica: 'Dois', valorCentavos: 200, pedidos: 1 },
    ],
    ultimoParcial: false,
    rotuloParcial: '',
  },
  status: ['RECEBIDO', 'EM_PRODUCAO', 'PRONTO', 'ENTREGUE'].map((status) => ({
    status,
    quantidade: api.pedidos.filter((p) => p.status === status).length,
  })),
  fila: fila(),
  alertas: [],
  maisVendidos: [],
})

const browser = await chromium.launch({ channel: 'msedge' })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
page.setDefaultTimeout(8000)
const erros = []
page.on('pageerror', (e) => erros.push(e.message))
// Só no navegador do teste: sem o StrictMode, a contagem de chamadas é a da produção.
await page.route(/\/src\/main\.tsx/, async (rota) => {
  const resposta = await rota.fetch()
  const fonte = await resposta.text()
  const nova = fonte.replace(/\(StrictMode,/, '(Symbol.for("react.fragment"),')
  if (nova === fonte) erros.push('StrictMode não encontrado em main.tsx')
  await rota.fulfill({ response: resposta, body: nova })
})

await page.route(
  (url) => url.pathname.startsWith('/api/'),
  async (rota) => {
    const req = rota.request()
    const url = new URL(req.url())
    const caminho = url.pathname.slice('/api'.length)
    const metodo = req.method()
    const json = (corpo, status = 200) =>
      rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) })
    if (caminho === '/auth/me') {
      return api.logado ? json({ usuario: { email: 'teste@example.com' } }) : json({ message: 'Não autenticado.' }, 401)
    }
    if (caminho === '/auth/login') {
      api.logado = true
      api.expirada = false
      return json({ usuario: { email: 'teste@example.com' } })
    }
    if (caminho === '/auth/logout') {
      api.logado = false
      return rota.fulfill({ status: 204 })
    }
    api.chamadas.push(`${metodo} ${caminho}${url.search}`)
    let corpo
    let status = 200
    if (api.expirada) [corpo, status] = [{ message: 'Sessão expirada.' }, 401]
    else if (metodo === 'PATCH') {
      if (api.falharPatch) [corpo, status] = [{ message: 'falhou' }, 500]
      else corpo = {}
    } else if (api.falhar) [corpo, status] = [{ message: 'falhou' }, 500]
    else if (caminho === '/dashboard/lote') {
      const partes = url.searchParams.get('incluir').split(',')
      corpo = {}
      if (partes.includes('visao-geral')) corpo.visaoGeral = visaoGeral(url.searchParams.get('periodo'))
      if (partes.includes('fila-producao')) corpo.filaProducao = fila()
      if (partes.includes('vendas-recentes')) corpo.vendasRecentes = []
      if (partes.includes('contadores-menu')) corpo.contadoresMenu = { producao: 0, estoque: 0 }
    } else if (caminho === '/orders') corpo = { data: api.pedidos.map(resumo), meta: { total: api.pedidos.length } }
    else {
      const p = api.pedidos.find((x) => caminho === `/orders/${x.id}`)
      if (p) corpo = detalhe(p)
      else [corpo, status] = [{ message: 'simulado' }, 404]
    }
    // O corpo vai como texto de agora: uma resposta presa chega com o estado antigo.
    const texto = JSON.stringify(corpo)
    if (api.segurar && `${metodo} ${caminho}`.includes(api.segurar)) {
      await new Promise((soltar) => api.presas.push(soltar))
    }
    if (metodo === 'PATCH' && status === 200) {
      api.pedidos.find((x) => caminho.includes(`/orders/${x.id}/`)).status = req.postDataJSON().status
    }
    return rota.fulfill({ status, contentType: 'application/json', body: texto })
  },
)

const resultados = []
const conferir = (nome, ok, detalheDoErro) => {
  resultados.push({ nome, ok: Boolean(ok), ...(ok ? {} : { detalhe: detalheDoErro }) })
  console.log(ok ? 'ok   ' : 'FALHA', nome, ok ? '' : JSON.stringify(detalheDoErro)?.slice(0, 400))
}
const esperar = (ms = 700) => page.waitForTimeout(ms)
const texto = (seletor = 'main') => page.locator(seletor).first().innerText()
const zerar = () => (api.chamadas = [])
const soltar = async () => {
  api.segurar = null
  api.presas.splice(0).forEach((s) => s())
  await esperar()
}
const ir = async (rota) => {
  await page.locator(`nav a[href="${rota}"]`).first().click()
  await page.mouse.move(900, 600)
  await page.waitForURL((u) => u.pathname === rota)
  await esperar()
}
const status = (t) => page.getByRole('status').filter({ hasText: t }).count()
const entrar = async () => {
  await page.fill('#login-email', 'teste@example.com')
  await page.fill('#login-senha', 'senha-simulada')
  await page.locator('form button[type="submit"]').click()
  // Volta para a tela de onde saiu, quando há uma.
  await page.waitForURL((u) => u.pathname !== '/admin/login')
  await esperar()
}
// Sem a consulta periódica (30 s) dos avisos, que pode cair no meio de um passo.
const lotes = () => api.chamadas.filter((c) => c.includes('/dashboard/lote') && !c.includes('vendas-recentes'))
const itemLista = (n) => page.locator(`section[aria-label="Lista de pedidos"] a`).filter({ hasText: `LAY-${n}` })
const itemFila = (n) => page.locator(`aside[aria-label="Pedidos na fila"] a`).filter({ hasText: `LAY-${n}` })

try {
  await page.goto(`${base}/admin/login`)
  await page.locator('#login-email').waitFor({ timeout: 60000 })
  zerar()
  await entrar()
  await page.getByText('Pedidos mes').waitFor({ timeout: 60000 })
  await esperar()
  conferir('abertura do painel: um lote só', api.chamadas.filter((c) => c.includes('/dashboard/lote')).length === 1, api.chamadas)

  // Primeira visita a cada tela, para encher o cache.
  await ir('/admin/pedidos')
  await ir('/admin/producao')
  await ir('/admin')

  // Voltar: dados na hora, com a API presa.
  api.segurar = 'GET /'
  zerar()
  await ir('/admin/pedidos')
  conferir('volta a Pedidos: lista na hora', (await itemLista(1001).count()) === 1, await texto())
  conferir('volta a Pedidos: ficha na hora', (await texto('article')).includes('Cliente'), await texto('article'))
  conferir('volta a Pedidos: indica atualização', (await status('Atualizando os pedidos')) === 1)
  conferir(
    'volta a Pedidos: uma chamada de lista, uma de ficha e um lote',
    api.chamadas.filter((c) => c.startsWith('GET /orders?')).length === 1 &&
      api.chamadas.filter((c) => /GET \/orders\/p/.test(c)).length === 1 &&
      lotes().length === 1,
    api.chamadas,
  )
  await page.screenshot({ path: new URL('pedidos-atualizando.png', import.meta.url).pathname.slice(1) })
  await soltar()
  conferir('Pedidos: indicador some', (await status('Atualizando')) === 0)

  api.segurar = 'GET /'
  zerar()
  await ir('/admin/producao')
  conferir('volta à Fila: lista na hora', (await itemFila(1001).count()) === 1, await texto())
  conferir('volta à Fila: indica atualização', (await status('Atualizando a fila')) === 1)
  conferir('volta à Fila: um lote só', lotes().length === 1, api.chamadas)
  await page.screenshot({ path: new URL('fila-atualizando.png', import.meta.url).pathname.slice(1) })
  await soltar()

  api.segurar = 'GET /'
  zerar()
  await ir('/admin')
  conferir('volta à Visão geral: números na hora', (await texto()).includes('Pedidos mes'), await texto())
  conferir('volta à Visão geral: indica atualização', (await status('Atualizando os números')) === 1)
  conferir('volta à Visão geral: um lote só', lotes().length === 1, api.chamadas)
  await soltar()

  // Períodos: cada um guardado na sua chave.
  await page.getByRole('button', { name: '7 dias' }).click()
  await esperar()
  api.segurar = 'GET /'
  await page.locator('[aria-label="Período"] button').nth(2).click()
  await esperar()
  conferir('período já visto aparece na hora', (await texto()).includes('Pedidos mes'), await texto())
  await soltar()

  // Erro na revalidação: mantém e avisa.
  api.falhar = true
  await ir('/admin/pedidos')
  let t = await texto()
  conferir('erro em Pedidos: mantém a lista e avisa', t.includes('LAY-1001') && t.includes('Não foi possível atualizar os pedidos'), t)
  t = await texto('article')
  conferir('erro na ficha do pedido: mantém e avisa', t.includes('Cliente') && t.includes('Não foi possível atualizar este pedido'), t)
  await ir('/admin/producao')
  t = await texto()
  conferir('erro na Fila: mantém e avisa', t.includes('LAY-1001') && t.includes('Não foi possível atualizar a fila'), t)
  await ir('/admin')
  t = await texto()
  conferir('erro na Visão geral: mantém e avisa', t.includes('Pedidos mes') && t.includes('Não foi possível atualizar os números'), t)
  api.falhar = false
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await esperar()
  conferir('tentar de novo limpa o aviso', !(await texto()).includes('Não foi possível'))

  // Mudança de status confirmada, com as buscas seguintes presas.
  await ir('/admin/producao')
  await itemFila(1001).click()
  await esperar()
  zerar()
  api.segurar = 'GET /'
  await page.getByRole('button', { name: 'Iniciar produção' }).click()
  await esperar()
  conferir('status novo na fila antes da resposta', (await itemFila(1001).innerText()).includes('Em produção'))
  conferir('status novo na ficha', await page.getByRole('button', { name: 'Marcar como pronto' }).count())
  conferir(
    'depois da mudança: um GET da ficha e um da fila',
    api.chamadas.filter((c) => /GET \/orders\/p1$/.test(c)).length === 1 && lotes().length === 1,
    api.chamadas,
  )
  await ir('/admin/pedidos')
  conferir('lista guardada já com o status novo', (await itemLista(1001).innerText()).includes('Em produção'), await texto())
  await ir('/admin')
  conferir('Visão geral antiga não reaparece', !(await texto()).includes('em produção: 0'), await texto())
  await soltar()
  conferir('Visão geral nova', (await texto()).includes('em produção: 1'), await texto())

  // Resposta pedida antes da mudança e entregue depois dela não vale.
  await ir('/admin/producao')
  await itemFila(1001).click()
  await esperar()
  api.segurar = 'PATCH'
  await page.getByRole('button', { name: 'Marcar como pronto' }).click()
  await esperar(300)
  const soltarPatch = api.presas.splice(0)
  api.segurar = 'GET /orders'
  await ir('/admin/pedidos')
  api.segurar = null
  const soltarAntigas = api.presas.splice(0)
  zerar()
  soltarPatch.forEach((s) => s())
  await esperar()
  conferir('PATCH confirmado atualiza a tela aberta', (await itemLista(1001).innerText()).includes('Pronto'), await texto())
  soltarAntigas.forEach((s) => s())
  await esperar()
  conferir('resposta antiga não sobrescreve', (await itemLista(1001).innerText()).includes('Pronto'), await texto())
  conferir('resposta antiga descartada é pedida de novo', api.chamadas.some((c) => c.startsWith('GET /orders?')), api.chamadas)
  conferir('sem ficar preso atualizando', (await status('Atualizando')) === 0)

  // PATCH com erro: nada afetado é reaproveitado e a ficha busca de novo.
  await ir('/admin/producao')
  await itemFila(1001).click()
  await esperar()
  api.falharPatch = true
  zerar()
  await page.getByRole('button', { name: 'Marcar como retirado' }).click()
  await esperar()
  conferir('falha na mudança: avisa', (await texto('article')).includes('Não foi possível mudar o status'))
  conferir(
    'falha na mudança: ficha e fila buscadas de novo',
    api.chamadas.some((c) => /GET \/orders\/p1$/.test(c)) && lotes().length === 1,
    api.chamadas,
  )
  api.falharPatch = false

  // Entregue, com o primeiro pedido escolhido só por padrão: a ficha continua nele.
  await ir('/admin')
  await ir('/admin/producao')
  zerar()
  await page.getByRole('button', { name: 'Marcar como retirado' }).click()
  await esperar()
  t = await texto('article')
  conferir('entregue: ficha continua no pedido', t.includes('Cliente Um') && t.includes('Pedido entregue'), t)
  conferir('entregue: sai da fila', (await itemFila(1001).count()) === 0)
  conferir('entregue: não abre o próximo', !api.chamadas.some((c) => /GET \/orders\/p2$/.test(c)), api.chamadas)

  // Logout e login: nada da sessão anterior.
  await ir('/admin/pedidos')
  await page.evaluate(async () => {
    const fonte = await (await fetch('/src/features/admin/cacheDados.ts')).text()
    const url = fonte.match(/"(\/src\/features\/admin\/cacheUrlMiniatura\.ts[^"]*)"/)[1]
    window.__miniaturas = await import(url)
    window.__dados = await import('/src/features/admin/cacheDados.ts')
  })
  const buscouDeNovo = () =>
    page.evaluate(async () => {
      let buscou = false
      await window.__miniaturas.urlMiniatura('arte-p2', async () => {
        buscou = true
        return { url: 'x', validaPorSegundos: 600 }
      })
      return buscou
    })
  conferir('antes de sair a URL da miniatura está guardada', !(await buscouDeNovo()))
  const sair = async () => {
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
    await page.waitForURL(/\/admin\/login/)
    await esperar()
  }
  await sair()
  conferir('logout limpa as URLs de miniatura', await buscouDeNovo())
  const semDados = async (momento) => {
    api.segurar = 'GET /'
    await entrar()
    await ir('/admin')
    let tela = await page.locator('body').innerText()
    conferir(`${momento}: Visão geral sem dados anteriores`, !tela.includes('Pedidos mes'), tela)
    await ir('/admin/pedidos')
    tela = await page.locator('body').innerText()
    conferir(`${momento}: Pedidos sem dados anteriores`, !/Cliente (Um|Dois)|LAY-100/.test(tela), tela)
    await ir('/admin/producao')
    tela = await page.locator('body').innerText()
    conferir(`${momento}: Fila sem dados anteriores`, !/Cliente (Um|Dois)|LAY-100/.test(tela), tela)
    await soltar()
  }
  await semDados('depois do logout')

  // Sessão expirada.
  await ir('/admin')
  await ir('/admin/pedidos')
  api.expirada = true
  api.logado = false
  await page.locator('nav a[href="/admin/producao"]').first().click()
  await page.waitForURL(/\/admin\/login/)
  await esperar()
  api.expirada = false
  await semDados('depois da sessão expirada')

  const guardado = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))
  conferir('nada de cliente no armazenamento do navegador', !guardado.includes('Cliente'), guardado)
} catch (e) {
  conferir('roteiro terminou', false, e.message.slice(0, 600))
}

await browser.close()
const falhas = resultados.filter((r) => !r.ok)
console.log(JSON.stringify({ total: resultados.length, falhas: falhas.length, erros }))
process.exit(falhas.length || erros.length ? 1 : 0)
