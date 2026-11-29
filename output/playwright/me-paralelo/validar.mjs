// Painel pedido em paralelo com o GET /auth/me. API simulada: nada chega ao backend nem ao banco.
// Uso: PLAYWRIGHT_DIR=<pasta do pacote playwright> node validar.mjs
//   BASE=<url>   app a validar (padrão http://localhost:5173)
//   SAIDA=<nome> grava o resultado em <nome>.json nesta pasta
//   ROTEIRO=medir  roda só a medição de tempos
// Com builds: npx vite preview --outDir <pasta> --port <porta> --strictPort
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const BASE = process.env.BASE || 'http://localhost:5173'
const aqui = fileURLToPath(new URL('.', import.meta.url))
const browser = await chromium.launch({ channel: 'msedge' })
const DICA = 'layne:sessao'
const res = { base: BASE, medidas: {}, ok: [], falhas: [], detalhes: {} }
const conferir = (nome, condicao, extra = '') => (condicao ? res.ok : res.falhas).push(`${nome}${extra ? ` (${extra})` : ''}`)
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))

const agora = new Date().toISOString()
const usuario = { email: 'teste@example.com' }
const fila = [{ id: 'p1', numero: '#LAY-12', cliente: 'Cliente Sigiloso', produto: 'Caneca branca', quantidade: 1, entrega: 'ENTREGA', status: 'RECEBIDO', prazo: '2020-01-01', previewId: null }]
const visao = {
  indicadores: [{ id: 'f', rotulo: 'Faturamento', valor: 4590, formato: 'moeda', apoio: '1 pagamento', icone: 'dinheiro', tom: 'rosa' }],
  vendas: { titulo: 'Vendas', descricao: 'No mês', ultimoParcial: true, rotuloParcial: 'hoje', pontos: [{ rotuloEixo: '1', rotuloDica: 'Dia 1', valorCentavos: 0, pedidos: 0 }, { rotuloEixo: '2', rotuloDica: 'Dia 2', valorCentavos: 4590, pedidos: 1 }] },
  status: [{ status: 'RECEBIDO', quantidade: 1 }, { status: 'EM_PRODUCAO', quantidade: 0 }, { status: 'PRONTO', quantidade: 0 }, { status: 'ENTREGUE', quantidade: 0 }],
  fila,
  alertas: [],
  maisVendidos: [],
}
const lote = { visaoGeral: visao, vendasRecentes: [], filaProducao: fila, contadoresMenu: { producao: 1, estoque: 0 } }
const pedido = {
  id: 'p1', number: 12, status: 'RECEBIDO', paymentStatus: 'PAGO', total: '45.90', subtotal: '39.90', shippingFee: '6.00', deliveryType: 'ENTREGA', createdAt: agora, notes: null,
  customer: { id: 'c', name: 'Cliente Sigiloso', email: 'c@example.com', whatsapp: '(83) 99999-0000' }, items: [], payments: [], statusHistory: [],
}

/** Contexto novo com a API simulada. `api` pode ser alterado durante o roteiro. */
async function abrir({ logado = true, dica = false, atrasoMe = 800, atrasoDados = 150, armazenamento = '' } = {}) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await contexto.addInitScript(
    ({ chave, dica, armazenamento }) => {
      if (dica && !sessionStorage.getItem('semente')) localStorage.setItem(chave, '1')
      sessionStorage.setItem('semente', '1')
      // Em about:blank o armazenamento não existe.
      if (location.protocol === 'about:') return
      if (armazenamento === 'bloqueado') {
        Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('bloqueado', 'SecurityError') } })
      }
      if (armazenamento === 'sem-escrita') {
        Storage.prototype.setItem = Storage.prototype.removeItem = () => { throw new DOMException('cheio', 'QuotaExceededError') }
      }
      // Registra tudo que chegou a aparecer na tela, mesmo por um instante.
      window.__visto = { dados: false, erro: false, painel: false, rotas: [location.pathname] }
      new MutationObserver(() => {
        const texto = document.body?.textContent ?? ''
        if (/Cliente Sigiloso|45,90/.test(texto)) {
          window.__visto.dados = true
          // Em relação ao início da navegação, sem depender do intervalo de sondagem do Playwright.
          window.__visto.dadosEm ??= Math.round(performance.now())
        }
        if (/Não foi possível/.test(texto)) window.__visto.erro = true
        if (document.querySelector('#conteudo-painel')) window.__visto.painel = true
      }).observe(document, { subtree: true, childList: true, characterData: true })
      for (const nome of ['pushState', 'replaceState']) {
        const original = history[nome].bind(history)
        history[nome] = (...args) => {
          original(...args)
          if (window.__visto.rotas.at(-1) !== location.pathname) window.__visto.rotas.push(location.pathname)
        }
      }
    },
    { chave: DICA, dica, armazenamento },
  )
  const page = await contexto.newPage()
  const api = { logado, atrasoMe, atrasoDados, statusMe: null, pedidos: [], erros: [], inicio: 0 }
  page.on('pageerror', (e) => api.erros.push(e.message))
  page.on('request', (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) api.inicio = Date.now()
    if (/\/assets\/(LayoutAdmin|VisaoGeralPage)-.*\.js$/.test(r.url()))
      api.pedidos.push({ caminho: 'codigo:' + r.url().split('/').pop().split('-')[0], t: Date.now() - api.inicio })
  })
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (rota) => {
      const url = new URL(rota.request().url())
      const caminho = url.pathname.slice(4)
      const registro = { caminho, t: Date.now() - api.inicio }
      api.pedidos.push(registro)
      const json = async (corpo, status = 200, atraso = 0) => {
        await pausa(atraso)
        registro.status = status
        registro.fim = Date.now() - api.inicio
        // O contexto pode ter fechado enquanto a resposta esperava.
        await rota.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) }).catch(() => {})
      }
      // A resposta reflete a sessão no momento em que o pedido saiu.
      const ok = api.logado
      if (caminho === '/auth/me') {
        if (api.statusMe) return json({ message: 'falha' }, api.statusMe, api.atrasoMe)
        return ok ? json({ usuario }, 200, api.atrasoMe) : json({ message: 'Não autenticado.' }, 401, api.atrasoMe)
      }
      if (caminho === '/auth/login') {
        api.logado = true
        return json({ usuario })
      }
      if (caminho === '/auth/logout') {
        api.logado = false
        return rota.fulfill({ status: 204 })
      }
      if (!ok) return json({ message: 'Sessão expirada.' }, 401, api.atrasoDados)
      if (caminho === '/dashboard/lote') return json(lote, 200, api.atrasoDados)
      if (caminho === '/orders') return json({ data: [pedido], meta: { total: 1 } }, 200, api.atrasoDados)
      if (caminho === '/orders/p1') return json(pedido, 200, api.atrasoDados)
      return json({ message: 'simulado' }, 404)
    },
  )
  const ir = (rota) => page.goto(BASE + rota, { waitUntil: 'commit' })
  const esperar = (ms = 1500) => page.waitForTimeout(ms)
  const onde = () => {
    const u = new URL(page.url())
    return u.pathname + u.search
  }
  const dicaSalva = () => page.evaluate((c) => { try { return localStorage.getItem(c) } catch { return 'bloqueado' } }, DICA)
  const visto = () => page.evaluate(() => window.__visto)
  const de = () => page.evaluate(() => history.state?.usr?.de ?? null)
  const quantos = (parte) => api.pedidos.filter((p) => p.caminho.startsWith(parte)).length
  const entrar = async () => {
    await page.fill('#login-email', usuario.email)
    await page.fill('#login-senha', 'senha-simulada')
    await page.locator('form button[type="submit"]').click()
  }
  const sair = () => page.getByRole('button', { name: 'Sair', exact: true }).click()
  return { contexto, page, api, ir, esperar, onde, dicaSalva, visto, de, quantos, entrar, sair }
}

async function cenario(nome, opcoes, roteiro) {
  const c = await abrir(opcoes)
  try {
    await roteiro(c)
    conferir(`${nome}: sem erro de JavaScript`, c.api.erros.length === 0, c.api.erros.join(' | ').slice(0, 300))
  } catch (e) {
    res.falhas.push(`${nome}: ${e.message.slice(0, 300)}`)
  }
  await c.contexto.close()
}

/* ---------- Medição: instante do lote em relação à navegação ---------- */
const REPETICOES = 7
const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
for (const [nome, opcoes] of [
  ['com sessão e dica, /me 800 ms', { dica: true }],
  ['com sessão sem dica (1º acesso), /me 800 ms', { dica: false }],
  ['com sessão e dica, /me 2000 ms', { dica: true, atrasoMe: 2000 }],
  ['com sessão e dica, /me 100 ms', { dica: true, atrasoMe: 100 }],
]) {
  const amostras = []
  for (let i = 0; i < REPETICOES; i++) {
    await cenario(`medir ${nome} #${i}`, opcoes, async ({ page, api, ir, visto }) => {
      await ir('/admin')
      await page.getByText('Cliente Sigiloso').first().waitFor({ timeout: 20000 })
      const dadosNaTela = (await visto()).dadosEm
      await pausa((opcoes.atrasoMe ?? 800) + 500)
      const p = (c) => api.pedidos.find((x) => x.caminho === c)
      amostras.push({
        mePedido: p('/auth/me').t,
        meRespondido: p('/auth/me').fim,
        codigoLayout: p('codigo:LayoutAdmin')?.t,
        lotePedido: p('/dashboard/lote').t,
        dadosNaTela,
        mes: api.pedidos.filter((x) => x.caminho === '/auth/me').length,
        lotes: api.pedidos.filter((x) => x.caminho === '/dashboard/lote').length,
      })
    })
  }
  res.medidas[nome] = Object.fromEntries(Object.keys(amostras[0] ?? {}).map((k) => [k, mediana(amostras.map((a) => a[k]))]))
}

if (process.env.ROTEIRO !== 'medir') {
  await cenario('com sessão e dica', { dica: true }, async (c) => {
    await c.ir('/admin')
    await c.esperar(2000)
    conferir('com sessão: fica no painel', c.onde() === '/admin', c.onde())
    conferir('com sessão: um lote só (sem remontar quando o /me chega)', c.quantos('/dashboard/lote') === 1, String(c.quantos('/dashboard/lote')))
    conferir('com sessão: mantém a dica', (await c.dicaSalva()) === '1')
    await c.page.locator('nav a[href="/admin/pedidos"]').first().click()
    await c.esperar()
    conferir('com sessão: navega entre telas', c.onde() === '/admin/pedidos' && (await c.visto()).dados)
  })

  await cenario('1º acesso com sessão', {}, async (c) => {
    await c.ir('/admin')
    await c.esperar(2000)
    conferir('sem dica: grava a dica após o /me', (await c.dicaSalva()) === '1')
  })

  await cenario('sem sessão, sem dica', { logado: false }, async (c) => {
    await c.ir('/admin/producao?busca=ana')
    await c.page.locator('#login-email').waitFor({ timeout: 15000 })
    const v = await c.visto()
    conferir('sem sessão: vai ao login', c.onde() === '/admin/login', c.onde())
    conferir('sem sessão: guarda o destino', (await c.de()) === '/admin/producao?busca=ana', String(await c.de()))
    conferir('sem sessão: nenhum pedido de dados', c.quantos('/dashboard') + c.quantos('/orders') === 0)
    conferir('sem sessão: painel nem monta', !v.painel && !v.dados && !v.erro)
    conferir('sem sessão: sem dica', (await c.dicaSalva()) === null)
  })

  for (const [rotulo, atrasoMe, atrasoDados] of [
    ['401 dos dados antes do /me', 800, 150],
    ['401 do /me antes dos dados', 300, 1500],
    ['401 simultâneos', 500, 500],
  ]) {
    for (const destino of ['/admin', '/admin/pedidos?busca=ana', '/admin/producao']) {
      const nome = `dica velha, ${rotulo}, ${destino}`
      await cenario(nome, { logado: false, dica: true, atrasoMe, atrasoDados }, async (c) => {
        await c.ir(destino)
        await c.esperar(3000)
        const v = await c.visto()
        const total = c.api.pedidos.filter((p) => p.caminho.startsWith('/')).length
        await c.esperar(1000)
        conferir(`${nome}: vai ao login`, c.onde() === '/admin/login', c.onde())
        conferir(`${nome}: guarda o destino`, (await c.de()) === destino, String(await c.de()))
        conferir(`${nome}: nenhum dado na tela`, !v.dados)
        conferir(`${nome}: sem tela de erro piscando`, !v.erro)
        conferir(`${nome}: um redirecionamento só`, v.rotas.filter((r) => r === '/admin/login').length === 1, v.rotas.join(' > '))
        conferir(`${nome}: sem pedidos em laço`, c.api.pedidos.filter((p) => p.caminho.startsWith('/')).length === total && c.quantos('/auth/me') === 1)
        conferir(`${nome}: apaga a dica`, (await c.dicaSalva()) === null)
        conferir(`${nome}: formulário visível`, await c.page.locator('#login-email').isVisible())
        res.detalhes[nome] = { rotas: v.rotas, painelMontado: v.painel, pedidos: c.api.pedidos.filter((p) => p.caminho.startsWith('/')) }
        await c.entrar()
        await c.esperar(2000)
        res.detalhes[nome].depoisDoLogin = c.onde()
        conferir(`${nome}: entra no painel depois do login`, c.onde().startsWith('/admin') && !c.onde().startsWith('/admin/login'), c.onde())
        conferir(`${nome}: regrava a dica no login`, (await c.dicaSalva()) === '1')
      })
    }
  }

  await cenario('dica velha: login aparece sem esperar o /me', { logado: false, dica: true, atrasoMe: 8000 }, async (c) => {
    await c.ir('/admin')
    await c.page.locator('#login-email').waitFor({ timeout: 6000 })
    conferir('401 dos dados: formulário aparece com o /me ainda pendente', c.api.pedidos.find((p) => p.caminho === '/auth/me').fim === undefined)
    await c.entrar()
    await c.esperar(9000)
    conferir('/me antigo (401) não derruba o login novo', c.onde().startsWith('/admin') && c.onde() !== '/admin/login', c.onde())
    conferir('/me antigo (401) não apaga a dica nova', (await c.dicaSalva()) === '1')
  })

  await cenario('401 atrasado depois do login', { logado: false, dica: true, atrasoMe: 200, atrasoDados: 7000 }, async (c) => {
    await c.ir('/admin')
    await c.page.locator('#login-email').waitFor({ timeout: 6000 })
    c.api.atrasoDados = 150
    conferir('401 atrasado: os dados ainda estavam pendentes no login', c.api.pedidos.some((p) => p.caminho === '/dashboard/lote' && p.fim === undefined))
    await c.entrar()
    await c.esperar(8000)
    conferir('401 de pedido anterior ao login não derruba a sessão nova', c.onde() === '/admin', c.onde())
    conferir('401 de pedido anterior ao login não apaga a dica', (await c.dicaSalva()) === '1')
  })

  await cenario('/admin/login com dica velha', { logado: false, dica: true }, async (c) => {
    await c.ir('/admin/login')
    await c.esperar(400)
    conferir('login com dica velha: espera o /me (sem painel)', c.onde() === '/admin/login' && !(await c.visto()).painel)
    await c.esperar(1500)
    const v = await c.visto()
    conferir('login com dica velha: mostra o formulário', await c.page.locator('#login-email').isVisible())
    conferir('login com dica velha: não redireciona nem pede dados', v.rotas.join() === '/admin/login' && c.quantos('/dashboard') === 0, v.rotas.join(' > '))
    conferir('login com dica velha: apaga a dica', (await c.dicaSalva()) === null)
  })

  await cenario('/admin/login com sessão', { dica: true }, async (c) => {
    await c.ir('/admin/login')
    await c.esperar(2500)
    conferir('login com sessão: redireciona ao painel', c.onde() === '/admin', c.onde())
  })

  await cenario('login e logout', { logado: false }, async (c) => {
    await c.ir('/admin/login')
    await c.esperar()
    await c.entrar()
    await c.esperar()
    conferir('login: entra no painel', c.onde() === '/admin', c.onde())
    conferir('login: grava só a marca', (await c.dicaSalva()) === '1')
    const salvo = await c.page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie)
    conferir('login: nada de token, e-mail ou dados no armazenamento', !/teste@|senha|token|Sigiloso|45,90/i.test(salvo), salvo)
    c.api.pedidos.length = 0
    await c.page.reload({ waitUntil: 'commit' })
    await c.esperar(2000)
    const p = (x) => c.api.pedidos.find((y) => y.caminho === x)
    conferir('recarregar logado: lote sai antes de o /me responder', p('/dashboard/lote').t < p('/auth/me').fim)
    await c.sair()
    await c.esperar()
    conferir('sair: vai ao login', c.onde() === '/admin/login', c.onde())
    conferir('sair: apaga a dica', (await c.dicaSalva()) === null)
    c.api.pedidos.length = 0
    await c.page.goto(BASE + '/admin')
    await c.esperar(2000)
    conferir('recarregar deslogado: sem dados', c.quantos('/dashboard') === 0 && !(await c.visto()).dados && c.onde() === '/admin/login')
  })

  await cenario('sair com o /me pendente', { dica: true, atrasoMe: 8000 }, async (c) => {
    await c.ir('/admin')
    await c.page.getByText('Cliente Sigiloso').first().waitFor({ timeout: 6000 })
    conferir('sair com /me pendente: dados vieram antes do /me', c.api.pedidos.find((p) => p.caminho === '/auth/me').fim === undefined)
    await c.sair()
    await c.page.locator('#login-email').waitFor({ timeout: 1500 })
    await c.esperar(8000)
    conferir('sair com /me pendente: fica no login', c.onde() === '/admin/login', c.onde())
    conferir('sair com /me pendente: o /me antigo não regrava a dica', (await c.dicaSalva()) === null)
  })

  await cenario('expiração durante o uso', { dica: true }, async (c) => {
    await c.ir('/admin')
    await c.esperar(2000)
    c.api.logado = false
    await c.page.locator('nav a[href="/admin/pedidos"]').first().click()
    await c.esperar()
    conferir('expiração: vai ao login guardando o destino', c.onde() === '/admin/login' && (await c.de()) === '/admin/pedidos', c.onde())
    conferir('expiração: apaga a dica', (await c.dicaSalva()) === null)
    conferir('expiração: sem tela de erro piscando', !(await c.visto()).erro)
  })

  await cenario('/me 500 com dica', { dica: true }, async (c) => {
    c.api.statusMe = 500
    await c.ir('/admin')
    await c.esperar(2000)
    conferir('/me 500: vai ao login (como antes)', c.onde() === '/admin/login', c.onde())
    conferir('/me 500: não apaga a dica (não é 401)', (await c.dicaSalva()) === '1')
  })

  for (const armazenamento of ['bloqueado', 'sem-escrita']) {
    await cenario(`armazenamento ${armazenamento}`, { armazenamento }, async (c) => {
      await c.ir('/admin')
      await c.page.getByText('Cliente Sigiloso').first().waitFor({ timeout: 10000 })
      const p = (x) => c.api.pedidos.find((y) => y.caminho === x)
      conferir(`${armazenamento}: painel abre, esperando o /me`, p('/dashboard/lote').t >= p('/auth/me').fim)
      await c.sair()
      await c.esperar()
      conferir(`${armazenamento}: sair funciona`, c.onde() === '/admin/login', c.onde())
      await c.entrar()
      await c.esperar()
      conferir(`${armazenamento}: login funciona`, c.onde() === '/admin', c.onde())
    })
  }

  await cenario('loja não depende da dica', { logado: false, dica: true }, async (c) => {
    await c.ir('/catalogo')
    await c.esperar(2000)
    conferir('loja: não pede dados do painel', c.onde() === '/catalogo' && c.quantos('/dashboard') === 0)
  })
}

await browser.close()
if (process.env.SAIDA) writeFileSync(`${aqui}${process.env.SAIDA}.json`, JSON.stringify(res, null, 1))
console.log(JSON.stringify({ medidas: res.medidas, ok: res.ok.length, falhas: res.falhas }, null, 1))
