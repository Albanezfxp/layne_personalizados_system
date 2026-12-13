import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { BuscaComFiltros } from '../../features/admin/components/BuscaComFiltros'
import { CampoBusca } from '../../features/admin/components/CampoBusca'
import { MenuEscolha } from '../../features/admin/components/MenuEscolha'
import {
  ROTULO_FASE,
  useClientesPainel,
  type ClientePainel,
} from '../../features/admin/useClientesPainel'
import { AvisoValoresOcultos, ValorOculto } from '../../features/admin/components/ValoresOcultos'
import { useValores } from '../../features/admin/ValoresContext'
import { formatarPreco } from '../../utils/formatarPreco'
import styles from './ClientesPage.module.css'

const POR_PAGINA = 10

const FILTROS = {
  todos: { rotulo: 'Todas as fases', filtrar: () => true },
  fiel: { rotulo: 'Fiéis', filtrar: (c: ClientePainel) => c.fase === 'fiel' },
  recorrente: { rotulo: 'Recorrentes', filtrar: (c: ClientePainel) => c.fase === 'recorrente' },
  novo: { rotulo: '1ª compra', filtrar: (c: ClientePainel) => c.fase === 'novo' },
  nunca: { rotulo: 'Nunca compraram', filtrar: (c: ClientePainel) => c.fase === 'nunca' },
  sumiu: { rotulo: 'Sumiram (60+ dias)', filtrar: (c: ClientePainel) => c.sumiu },
}
type Filtro = keyof typeof FILTROS

const ORDENS: Record<Chave, string> = {
  gasto: 'Maior gasto',
  compras: 'Mais compras',
  ticket: 'Maior ticket',
  dias: 'Comprou há menos tempo',
  nome: 'Nome (A–Z)',
}

type Chave = 'nome' | 'compras' | 'gasto' | 'ticket' | 'dias'
/** Ordens que revelariam quem gasta mais: só com os valores liberados. */
const DE_VALOR = new Set<Chave>(['gasto', 'ticket'])
const CHAVES: Chave[] = ['nome', 'compras', 'gasto', 'ticket', 'dias']
/** Nome e última compra começam do menor; os números, do maior. */
const SENTIDO_INICIAL: Record<Chave, 1 | -1> = { nome: 1, compras: -1, gasto: -1, ticket: -1, dias: 1 }

function valorDe(c: ClientePainel, chave: Chave): number {
  if (chave === 'compras') return c.compras
  if (chave === 'gasto') return c.gastoCentavos
  if (chave === 'ticket') return c.ticketCentavos
  return c.dias ?? Number.MAX_SAFE_INTEGER
}

/** "83998712204" vira "(83) 99871-2204"; sem o 55 do país. */
function formatarWhatsapp(bruto: string): string {
  let d = bruto.replace(/\D/g, '')
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return bruto
}

function linkWhatsapp(bruto: string): string {
  const d = bruto.replace(/\D/g, '')
  return `https://wa.me/${d.length <= 11 ? `55${d}` : d}`
}

function ultimaCompra(dias: number | null): string {
  if (dias === null) return 'Sem pedidos'
  if (dias <= 1) return dias === 0 ? 'Hoje' : 'Ontem'
  return `há ${dias} dias`
}

function baixarCsv(clientes: ClientePainel[], comValores: boolean) {
  const celula = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const linhas = [
    ['Nome', 'E-mail', 'WhatsApp', 'Compras', ...(comValores ? ['Total gasto', 'Ticket médio'] : []), 'Última compra', 'Fase'],
    ...clientes.map((c) => [
      c.nome,
      c.email,
      formatarWhatsapp(c.whatsapp),
      c.compras,
      ...(comValores ? [formatarPreco(c.gastoCentavos), formatarPreco(c.ticketCentavos)] : []),
      ultimaCompra(c.dias),
      ROTULO_FASE[c.fase],
    ]),
  ]
  // BOM e ponto e vírgula: o Excel em português abre com acentos e colunas certas.
  const texto = '﻿' + linhas.map((l) => l.map(celula).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'clientes.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function chaveValida<T extends object>(mapa: T, valor: string | null, padrao: keyof T): keyof T {
  return valor && valor in mapa ? (valor as keyof T) : padrao
}

/* ---------- Peças ---------- */

/* ---------- Tela ---------- */

/**
 * Clientes: tabela de trabalho com compras pelo e-mail, ordenação, seleção em lote e exportação.
 * Busca, fase, ordem e página ficam na URL.
 */
export default function ClientesPage() {
  const [params, setParams] = useSearchParams()
  const { clientes, carregando, atualizando, erro, temDados, recarregar } = useClientesPainel()
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set())
  const [avisoCopia, setAvisoCopia] = useState('')

  const busca = params.get('busca') ?? ''
  const fase = chaveValida(FILTROS, params.get('ver'), 'todos') as Filtro
  const { liberado } = useValores()
  const pedida = (CHAVES as string[]).includes(params.get('ordem') ?? '') ? (params.get('ordem') as Chave) : null
  const permitida = (k: Chave) => liberado || !DE_VALOR.has(k)
  const chave: Chave = pedida && permitida(pedida) ? pedida : liberado ? 'gasto' : 'compras'
  const sentido: 1 | -1 =
    pedida !== chave
      ? SENTIDO_INICIAL[chave]
      : params.get('sentido') === 'asc' ? 1 : params.get('sentido') === 'desc' ? -1 : SENTIDO_INICIAL[chave]

  function atualizar(mudancas: Record<string, string>) {
    const novo = new URLSearchParams(params)
    for (const [k, v] of Object.entries(mudancas)) {
      if (v) novo.set(k, v)
      else novo.delete(k)
    }
    setParams(novo, { replace: true })
  }

  function ordenar(nova: Chave) {
    if (nova === chave) atualizar({ ordem: nova, sentido: sentido === 1 ? 'desc' : 'asc', pagina: '' })
    else atualizar({ ordem: nova, sentido: '', pagina: '' })
  }

  const resumo = useMemo(() => {
    const compraram = clientes.filter((c) => c.compras > 0)
    const gasto = clientes.reduce((t, c) => t + c.gastoCentavos, 0)
    const pedidos = clientes.reduce((t, c) => t + c.compras, 0)
    return {
      recompra: compraram.length ? Math.round((clientes.filter((c) => c.compras >= 2).length / compraram.length) * 100) : 0,
      ticket: pedidos ? Math.round(gasto / pedidos) : 0,
    }
  }, [clientes])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const digitos = termo.replace(/\D/g, '')
    return clientes
      .filter(FILTROS[fase].filtrar)
      .filter(
        (c) =>
          !termo ||
          c.nome.toLowerCase().includes(termo) ||
          c.email.toLowerCase().includes(termo) ||
          (digitos !== '' && c.whatsapp.replace(/\D/g, '').includes(digitos)),
      )
      .sort((a, b) =>
        chave === 'nome'
          ? sentido * a.nome.localeCompare(b.nome, 'pt-BR')
          : sentido * (valorDe(a, chave) - valorDe(b, chave)) || a.nome.localeCompare(b.nome, 'pt-BR'),
      )
  }, [clientes, busca, fase, chave, sentido])

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const pagina = Math.min(Math.max(1, Number(params.get('pagina')) || 1), paginas)
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  // Como no frete: as ações em lote só atingem o que o filtro mostra.
  const selecionados = filtrados.filter((c) => marcados.has(c.id))
  const todosMarcados = visiveis.length > 0 && visiveis.every((c) => marcados.has(c.id))

  function alternar(id: string) {
    const novo = new Set(marcados)
    if (!novo.delete(id)) novo.add(id)
    setMarcados(novo)
  }

  function alternarTodos() {
    const novo = new Set(marcados)
    for (const c of visiveis) {
      if (todosMarcados) novo.delete(c.id)
      else novo.add(c.id)
    }
    setMarcados(novo)
  }

  async function copiarEmails() {
    try {
      await navigator.clipboard.writeText(selecionados.map((c) => c.email).join(', '))
      setAvisoCopia('E-mails copiados')
    } catch {
      setAvisoCopia('Não deu para copiar')
    }
    setTimeout(() => setAvisoCopia(''), 2500)
  }

  const setaDe = (k: Chave) => (k === chave ? (sentido === 1 ? '↑' : '↓') : '')

  const cabeca = (k: Chave, rotulo: string) => {
    return (
      <button
        key={k}
        type="button"
        className={styles.th}
        aria-pressed={k === chave}
        aria-label={`${rotulo}: ordenar`}
        onClick={() => ordenar(k)}
      >
        {rotulo} {setaDe(k)}
      </button>
    )
  }

  return (
    <>
      <title>Clientes · Painel Layne</title>

      <header className={styles.cabecalho}>
        <div className={styles.titulos}>
          <h1 className={styles.titulo}>Clientes</h1>
          {temDados && (
            <p className={styles.subtitulo}>
              {clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'} · {resumo.recompra}% já voltaram a
              comprar
              {liberado && ` · ticket médio ${formatarPreco(resumo.ticket)}`}
            </p>
          )}
        </div>

        <div className={styles.ferramentas}>
<BuscaComFiltros
  busca={
    <CampoBusca
            rotulo="Nome, e-mail ou WhatsApp"
            valor={busca}
            onMudar={(valor) => atualizar({ busca: valor, pagina: '' })}
          />
  }
>
          <MenuEscolha
            rotulo="Quais clientes mostrar"
            icone="filtro"
            atual={fase}
            opcoes={Object.entries(FILTROS).map(([k, v]) => [k as Filtro, v.rotulo])}
            onEscolher={(v) => atualizar({ ver: v === 'todos' ? '' : v, pagina: '' })}
            contagem={temDados ? clientes.filter(FILTROS[fase].filtrar).length : undefined}
          />

          <div className={styles.soCelular}>
            <MenuEscolha
              rotulo="Ordenar clientes"
              atual={chave}
              opcoes={(Object.entries(ORDENS) as Array<[Chave, string]>).filter(([k]) => permitida(k))}
              onEscolher={(v) => atualizar({ ordem: v, sentido: '', pagina: '' })}
              conteudo={
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 6h16M7 12h10M10 18h4" />
                  </svg>
                  Ordenar
                </>
              }
            />
          </div>
</BuscaComFiltros>
        </div>
      </header>

      {!temDados && carregando && <CarregandoGota texto="Carregando os clientes" />}

      {!temDados && erro && (
        <div className={styles.estado} role="alert">
          <p>Não deu para carregar os clientes.</p>
          <button type="button" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {temDados && !liberado && (
        <AvisoValoresOcultos
          titulo="Total gasto e ticket médio ocultos"
          texto="Esses totais são visíveis só para o proprietário."
        />
      )}

      {temDados && (
        <section className={styles.card} aria-label="Tabela de clientes" aria-busy={atualizando}>
          {selecionados.length > 0 && (
            <div className={styles.barraLote} role="status">
              <strong>
                {selecionados.length} {selecionados.length === 1 ? 'selecionado' : 'selecionados'}
              </strong>
              <span className={styles.aviso}>{avisoCopia}</span>
              <button type="button" className={styles.botaoLote} onClick={copiarEmails}>
                Copiar e-mails
              </button>
              <button type="button" className={styles.botaoLote} onClick={() => baixarCsv(selecionados, liberado)}>
                Exportar CSV
              </button>
              {selecionados.length === 1 ? (
                <a
                  className={`${styles.botaoLote} ${styles.botaoRosa}`}
                  href={linkWhatsapp(selecionados[0].whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Chamar no WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  className={`${styles.botaoLote} ${styles.botaoRosa}`}
                  disabled
                  title="O WhatsApp abre uma conversa por vez: selecione um cliente"
                >
                  Chamar no WhatsApp
                </button>
              )}
              <button type="button" className={`${styles.botaoLote} ${styles.botaoLimpar}`} onClick={() => setMarcados(new Set())}>
                Limpar
              </button>
            </div>
          )}

          <div className={styles.rolagem}>
            <div className={styles.tabela} role="table" aria-label="Clientes">
              <div className={`${styles.linha} ${styles.cabecalhoLista}`} role="row">
                <input
                  type="checkbox"
                  className={styles.caixa}
                  aria-label="Selecionar todos desta página"
                  checked={todosMarcados}
                  onChange={alternarTodos}
                />
                {cabeca('nome', 'Cliente')}
                <span className={styles.th}>E-mail</span>
                <span className={styles.th}>WhatsApp</span>
                {cabeca('compras', 'Compras')}
                {liberado ? cabeca('gasto', 'Total') : <span className={styles.th}>Total</span>}
                {liberado ? cabeca('ticket', 'Ticket') : <span className={styles.th}>Ticket</span>}
                {cabeca('dias', 'Última compra')}
                <span className={styles.th}>Fase</span>
              </div>

              {visiveis.map((c) => (
                <div key={c.id} className={styles.linha} role="row" data-marcado={marcados.has(c.id) || undefined}>
                  <input
                    type="checkbox"
                    className={`${styles.caixa} ${styles.aCaixa}`}
                    aria-label={`Selecionar ${c.nome}`}
                    checked={marcados.has(c.id)}
                    onChange={() => alternar(c.id)}
                  />
                  <span className={`${styles.celula} ${styles.aNome}`} data-forte>
                    {c.nome}
                  </span>
                  <span className={`${styles.celula} ${styles.aEmail}`} data-mudo title={c.email}>
                    {c.email}
                  </span>
                  <span className={`${styles.celula} ${styles.aWhats}`} data-mudo>
                    <a
                      className={styles.zap}
                      href={linkWhatsapp(c.whatsapp)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Chamar ${c.nome} no WhatsApp: ${formatarWhatsapp(c.whatsapp)}`}
                    >
                      {formatarWhatsapp(c.whatsapp)}
                    </a>
                  </span>
                  <span className={`${styles.celula} ${styles.aCompras}`} data-rotulo="Compras" data-forte>
                    {c.compras}×
                  </span>
                  <span className={`${styles.celula} ${styles.aGasto}`} data-rotulo="Total gasto">
                    {!liberado ? <ValorOculto /> : c.compras ? formatarPreco(c.gastoCentavos) : '—'}
                  </span>
                  <span className={`${styles.celula} ${styles.aTicket}`} data-rotulo="Ticket médio">
                    {!liberado ? <ValorOculto /> : c.compras ? formatarPreco(c.ticketCentavos) : '—'}
                  </span>
                  <span className={`${styles.celula} ${styles.aUltima}`} data-rotulo="Última compra" data-alerta={c.sumiu || undefined}>
                    {ultimaCompra(c.dias)}
                  </span>
                  <span className={`${styles.fase} ${styles.aFase}`} data-fase={c.fase}>
                    {ROTULO_FASE[c.fase]}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {visiveis.length === 0 && (
            <p className={styles.vazio}>
              {clientes.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.'}
            </p>
          )}

          <nav className={styles.rodape} aria-label="Páginas">
            <span>
              {filtrados.length} de {clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'}
            </span>
            <span className={styles.paginas}>
              {paginas > 1 && (
                <button
                  type="button"
                  className={styles.botaoPagina}
                  disabled={pagina <= 1}
                  onClick={() => atualizar({ pagina: pagina - 1 > 1 ? String(pagina - 1) : '' })}
                >
                  Anterior
                </button>
              )}
              <span aria-live="polite" className={styles.paginaTexto}>
                Página {pagina} de {paginas}
              </span>
              {paginas > 1 && (
                <button
                  type="button"
                  className={styles.botaoPagina}
                  disabled={pagina >= paginas}
                  onClick={() => atualizar({ pagina: String(pagina + 1) })}
                >
                  Próxima
                </button>
              )}
            </span>
          </nav>
        </section>
      )}
    </>
  )
}
