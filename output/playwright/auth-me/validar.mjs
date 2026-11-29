// Conta as chamadas a GET /auth/me com a API simulada (nada chega ao backend nem ao banco).
// Uso: PLAYWRIGHT_DIR=<pasta do pacote playwright> node validar.mjs  (dev server em BASE, padrão :5173)
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright')
const base = process.env.BASE || 'http://localhost:5173'
const usuario = { email: 'teste@example.com' }
const browser = await chromium.launch({ channel: 'msedge' })
const resultados = []

async function cenario(nome, { logado = true } = {}, roteiro) {
  const contexto = await browser.newContext({ viewport: { width: 1440, height: 800 } })
  const page = await contexto.newPage()
  const api = { logado, expirada: false, loginFalha: false, segurar: false, presas: [], me: 0 }
  const erros = []
  if (process.env.SEM_STRICT) {
    // Só no navegador do teste: troca o StrictMode por um Fragment, sem tocar no arquivo.
    await page.route(/\/src\/main\.tsx/, async (rota) => {
      const resposta = await rota.fetch()
      const fonte = await resposta.text()
      const nova = fonte.replace(/\(StrictMode,/, '(Symbol.for("react.fragment"),')
      if (nova === fonte) erros.push('SEM_STRICT: StrictMode não encontrado em main.tsx')
      await rota.fulfill({ response: resposta, body: nova })
    })
  }
  page.on('pageerror', (e) => erros.push(e.message))
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (rota) => {
      const req = rota.request()
      const caminho = new URL(req.url()).pathname
      const headers = {
        'access-control-allow-origin': base,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'Content-Type',
        'access-control-allow-methods': 'GET,POST,PATCH,DELETE',
      }
      const json = (corpo, status = 200) =>
        rota.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(corpo) })
      if (req.method() === 'OPTIONS') return rota.fulfill({ status: 204, headers })
      if (caminho === '/api/auth/me') {
        api.me++
        // A resposta reflete a sessão no momento em que o pedido saiu.
        const ok = api.logado
        if (api.segurar) await new Promise((soltar) => api.presas.push(soltar))
        return ok ? json({ usuario }) : json({ message: 'Não autenticado.' }, 401)
      }
      if (caminho === '/api/auth/login') {
        if (api.loginFalha) return json({ message: 'E-mail ou senha incorretos.' }, 401)
        api.logado = true
        api.expirada = false
        return json({ usuario })
      }
      if (caminho === '/api/auth/logout') {
        api.logado = false
        return rota.fulfill({ status: 204, headers })
      }
      if (api.expirada) return json({ message: 'Sessão expirada.' }, 401)
      return json({ message: 'simulado' }, 404)
    },
  )

  const passos = []
  const esperar = () => page.waitForTimeout(1200)
  const onde = () => new URL(page.url()).pathname
  const anotar = (passo, extra = {}) => {
    passos.push({ passo, me: api.me, rota: onde(), ...extra })
    api.me = 0
  }
  // Espera o primeiro /me sair (o dev server pode demorar) antes de contar.
  const comMe = async (navegar) => {
    const pedido = page.waitForRequest(/\/auth\/me/, { timeout: 60000 })
    await navegar()
    await pedido
    await esperar()
  }
  const abrir = (rota) => comMe(() => page.goto(base + rota))
  const recarregar = () => comMe(() => page.reload())
  const entrar = async () => {
    await page.fill('#login-email', usuario.email)
    await page.fill('#login-senha', 'senha-simulada')
    await page.locator('form button[type="submit"]').click()
    await esperar()
  }
  try {
    await roteiro({ page, api, anotar, abrir, recarregar, entrar, esperar })
  } catch (e) {
    passos.push({ passo: 'FALHA', erro: e.message.slice(0, 300) })
  }
  resultados.push({ nome, passos, erros })
  await contexto.close()
}

await cenario('painel logado: abrir, navegar e recarregar', {}, async ({ page, anotar, abrir, recarregar, esperar }) => {
  await abrir('/admin')
  anotar('abrir /admin')
  await page.locator('nav a[href="/admin/pedidos"]').first().click()
  await esperar()
  anotar('navegar para pedidos')
  await recarregar()
  anotar('recarregar')
})

await cenario('visitante no painel', { logado: false }, async ({ anotar, abrir }) => {
  await abrir('/admin')
  anotar('abrir /admin sem sessão')
})

await cenario('login e logout', { logado: false }, async ({ page, api, anotar, abrir, recarregar, entrar, esperar }) => {
  await abrir('/admin/login')
  anotar('abrir login')
  api.loginFalha = true
  await entrar()
  anotar('login errado', { alerta: (await page.locator('#login-erro').innerText()).trim() })
  api.loginFalha = false
  await entrar()
  anotar('login certo')
  await recarregar()
  anotar('recarregar logado')
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await esperar()
  anotar('sair')
  await recarregar()
  anotar('recarregar deslogado')
})

await cenario('sessão expirada (401 em rota admin)', {}, async ({ page, api, anotar, abrir, recarregar, esperar }) => {
  await abrir('/admin')
  anotar('abrir /admin')
  api.expirada = true
  api.logado = false
  await page.locator('nav a[href="/admin/pedidos"]').first().click()
  await esperar()
  anotar('401 em pedidos')
  await recarregar()
  anotar('recarregar')
})

await cenario('/me lento', {}, async ({ page, api, anotar, abrir, esperar }) => {
  api.segurar = true
  await abrir('/admin')
  anotar('pendente')
  api.presas.splice(0).forEach((soltar) => soltar())
  await esperar()
  anotar('respondido')
  await page.getByRole('button', { name: 'Sair', exact: true }).waitFor({ timeout: 3000 })
})

// Corridas: a tela mostra "Carregando" enquanto o /me está pendente, então as
// ações são disparadas direto no valor do contexto (via árvore do React).
const acao = (page, nome) =>
  page.evaluate(async (nome) => {
    const raiz = document.getElementById('root')
    // stateNode.current: a árvore atual (a chave do contêiner pode apontar para a antiga).
    const pilha = [raiz[Object.keys(raiz).find((k) => k.startsWith('__reactContainer'))].stateNode.current]
    while (pilha.length) {
      const f = pilha.pop()
      const v = f.memoizedProps?.value
      if (v?.login && v?.logout) {
        if (nome === 'login') await v.login('teste@example.com', 'x')
        else await v.logout()
        return
      }
      if (f.sibling) pilha.push(f.sibling)
      if (f.child) pilha.push(f.child)
    }
    throw new Error('contexto de auth não encontrado')
  }, nome)

for (const [nome, logado, disparar] of [
  ['corrida: login com /me (401) pendente', false, (page) => acao(page, 'login')],
  ['corrida: logout com /me (200) pendente', true, (page) => acao(page, 'logout')],
  [
    'corrida: sessão expirada com /me (200) pendente',
    true,
    (page) => page.evaluate(() => window.dispatchEvent(new Event('layne:sessao-expirada'))),
  ],
]) {
  await cenario(nome, { logado }, async ({ page, api, anotar, abrir, esperar }) => {
    api.segurar = true
    await abrir('/admin')
    await disparar(page)
    await esperar()
    anotar('ação feita, /me ainda pendente')
    api.presas.splice(0).forEach((soltar) => soltar())
    await esperar()
    anotar('/me antigo respondeu')
  })
}

// Compartilhamento no serviço: usa a mesma URL de módulo que o AuthContext importa.
await cenario('authService.me(): compartilhar e liberar', {}, async ({ page, api, anotar, abrir, esperar }) => {
  await abrir('/catalogo')
  anotar('abrir a loja')
  await page.evaluate(async () => {
    const fonte = await (await fetch('/src/features/auth/AuthContext.tsx')).text()
    window.__auth = await import(fonte.match(/"(\/src\/features\/auth\/authService\.ts[^"]*)"/)[1])
    window.__p = []
  })
  const chamar = () => page.evaluate(() => void window.__p.push(window.__auth.me().catch(() => null)))
  api.segurar = true
  await chamar()
  await chamar()
  await esperar()
  anotar('2 chamadas simultâneas')
  await page.evaluate(() => window.__auth.logout())
  await chamar()
  await esperar()
  anotar('me() depois de logout, com a antiga pendente')
  api.presas.shift()?.()
  await esperar()
  await chamar()
  await esperar()
  anotar('antiga terminou; me() de novo com a nova pendente')
  api.segurar = false
  api.presas.splice(0).forEach((soltar) => soltar())
  await esperar()
  await chamar()
  await esperar()
  anotar('me() depois de tudo terminado (sem cache)')
})

await browser.close()
console.log(JSON.stringify(resultados, null, 1))
