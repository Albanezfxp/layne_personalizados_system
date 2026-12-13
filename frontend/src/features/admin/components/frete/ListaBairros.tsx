import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { formatarPreco } from '../../../../utils/formatarPreco'
import {
  emCentavos,
  ROTULO_SITUACAO,
  situacaoDe,
  textoPrazo,
  type BairroFrete,
  type GrupoFrete,
  type SituacaoBairro,
} from '../../useFretePainel'
import { BuscaComFiltros } from '../BuscaComFiltros'
import { CampoBusca } from '../CampoBusca'
import { MenuEscolha } from '../MenuEscolha'
import styles from './frete.module.css'

const POR_PAGINA = 12

type Chave = 'nome' | 'valor' | 'prazo' | 'pedidos'
const CHAVES: Chave[] = ['nome', 'valor', 'prazo', 'pedidos']
/** Bairro e números do menor para o maior; pedidos, do maior. */
const SENTIDO_INICIAL: Record<Chave, 1 | -1> = { nome: 1, valor: 1, prazo: 1, pedidos: -1 }
const ORDENS: Record<Chave, string> = {
  nome: 'Bairro (A–Z)',
  valor: 'Menor frete',
  prazo: 'Menor prazo',
  pedidos: 'Mais pedidos',
}

type Situacao = 'todas' | SituacaoBairro
const FILTROS_SITUACAO: Array<[Situacao, string]> = [
  ['todas', 'Qualquer situação'],
  ['confirmar', 'A confirmar'],
  ['confirmado', 'Confirmados'],
  ['desativado', 'Desativados'],
]

const CIDADES: Array<[string, string]> = [
  ['todas', 'Todas as cidades'],
  ['Cabedelo', 'Cabedelo'],
  ['João Pessoa', 'João Pessoa'],
]

/** "Manaíra" e "manaira" são o mesmo na busca. */
const semAcento = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function valorDe(b: BairroFrete, chave: Chave): number {
  if (chave === 'valor') return emCentavos(b.valor)
  if (chave === 'prazo') return b.prazoDias ?? Number.MAX_SAFE_INTEGER
  return b.pedidos
}

interface ListaBairrosProps {
  bairros: BairroFrete[]
  grupos: GrupoFrete[]
  atualizando: boolean
  /** Pedidos pagos de entrega no período de `pedidos`, para o cabeçalho da coluna. */
  diasResumo: number
  onMover: (selecionados: BairroFrete[]) => void
  onDefinirSituacao: (selecionados: BairroFrete[], ativo: boolean) => void
  ocupado: boolean
}

/**
 * Todos os bairros atendidos, no formato da tela de Clientes: busca, filtros, ordenação,
 * seleção em lote e paginação. Busca, filtros, ordem e página ficam na URL.
 */
export function ListaBairros({ bairros, grupos, atualizando, diasResumo, onMover, onDefinirSituacao, ocupado }: ListaBairrosProps) {
  const [params, setParams] = useSearchParams()
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set())

  const busca = params.get('busca') ?? ''
  const cidade = CIDADES.some(([v]) => v === params.get('cidade')) ? (params.get('cidade') as string) : 'todas'
  const grupoId = grupos.some((g) => g.id === params.get('grupo')) ? (params.get('grupo') as string) : 'todos'
  const situacao = FILTROS_SITUACAO.some(([v]) => v === params.get('ver')) ? (params.get('ver') as Situacao) : 'todas'
  const chave = (CHAVES as string[]).includes(params.get('ordem') ?? '') ? (params.get('ordem') as Chave) : 'nome'
  const sentido: 1 | -1 =
    params.get('sentido') === 'asc' ? 1 : params.get('sentido') === 'desc' ? -1 : SENTIDO_INICIAL[chave]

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

  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim())
    return bairros
      .filter((b) => cidade === 'todas' || b.cidade === cidade)
      .filter((b) => grupoId === 'todos' || b.grupoId === grupoId)
      .filter((b) => situacao === 'todas' || situacaoDe(b) === situacao)
      .filter((b) => !termo || semAcento(b.nome).includes(termo) || semAcento(b.grupo).includes(termo))
      .sort((a, b) =>
        chave === 'nome'
          ? sentido * a.nome.localeCompare(b.nome, 'pt-BR')
          : sentido * (valorDe(a, chave) - valorDe(b, chave)) || a.nome.localeCompare(b.nome, 'pt-BR'),
      )
  }, [bairros, busca, cidade, grupoId, situacao, chave, sentido])

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const pagina = Math.min(Math.max(1, Number(params.get('pagina')) || 1), paginas)
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  // O lote só age no que o filtro mostra: um marcado que ficou escondido não entra na ação.
  const selecionados = filtrados.filter((b) => marcados.has(b.id))
  const todosMarcados = visiveis.length > 0 && visiveis.every((b) => marcados.has(b.id))
  const algumAtivo = selecionados.some((b) => b.ativo)
  const algumInativo = selecionados.some((b) => !b.ativo)

  function alternar(id: string) {
    const novo = new Set(marcados)
    if (!novo.delete(id)) novo.add(id)
    setMarcados(novo)
  }

  function alternarTodos() {
    const novo = new Set(marcados)
    for (const b of visiveis) {
      if (todosMarcados) novo.delete(b.id)
      else novo.add(b.id)
    }
    setMarcados(novo)
  }

  const setaDe = (k: Chave) => (k === chave ? (sentido === 1 ? '↑' : '↓') : '')

  const cabeca = (k: Chave, rotulo: string) => (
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

  const opcoesGrupo: Array<[string, string]> = [['todos', 'Todos os grupos'], ...grupos.map((g): [string, string] => [g.id, g.nome])]

  return (
    <>
      <div className={styles.ferramentas}>
<BuscaComFiltros
  busca={
    <CampoBusca rotulo="Bairro ou grupo" valor={busca} onMudar={(valor) => atualizar({ busca: valor, pagina: '' })} />
  }
>
        <MenuEscolha
          rotulo="Cidade"
          icone="cidade"
          atual={cidade}
          opcoes={CIDADES}
          onEscolher={(v) => atualizar({ cidade: v === 'todas' ? '' : v, pagina: '' })}
        />

        <MenuEscolha
          rotulo="Grupo de frete"
          icone="grupo"
          atual={grupoId}
          opcoes={opcoesGrupo}
          onEscolher={(v) => atualizar({ grupo: v === 'todos' ? '' : v, pagina: '' })}
        />

        <MenuEscolha
          rotulo="Situação do bairro"
          icone="filtro"
          atual={situacao}
          opcoes={FILTROS_SITUACAO}
          onEscolher={(v) => atualizar({ ver: v === 'todas' ? '' : v, pagina: '' })}
          contagem={filtrados.length}
        />

        <div className={styles.soCelular}>
          <MenuEscolha
            rotulo="Ordenar bairros"
            atual={chave}
            opcoes={(Object.entries(ORDENS) as Array<[Chave, string]>).map(([k, v]) => [k, v])}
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

      <section className={styles.card} aria-label="Tabela de bairros" aria-busy={atualizando}>
        {selecionados.length > 0 && (
          <div className={styles.barraLote} role="status">
            <strong>
              {selecionados.length} {selecionados.length === 1 ? 'selecionado' : 'selecionados'}
            </strong>
            <span className={styles.aviso} />
            <button
              type="button"
              className={`${styles.botaoLote} ${styles.botaoRosa}`}
              disabled={ocupado}
              onClick={() => onMover(selecionados)}
            >
              Mover para grupo…
            </button>
            {algumAtivo && (
              <button type="button" className={styles.botaoLote} disabled={ocupado} onClick={() => onDefinirSituacao(selecionados, false)}>
                Desativar
              </button>
            )}
            {algumInativo && (
              <button type="button" className={styles.botaoLote} disabled={ocupado} onClick={() => onDefinirSituacao(selecionados, true)}>
                Ativar
              </button>
            )}
            <button type="button" className={`${styles.botaoLote} ${styles.botaoLimpar}`} onClick={() => setMarcados(new Set())}>
              Limpar
            </button>
          </div>
        )}

        <div className={styles.rolagem}>
          <div className={styles.tabela} role="table" aria-label="Bairros atendidos">
            <div className={`${styles.linha} ${styles.cabecalhoLista}`} role="row">
              <input
                type="checkbox"
                className={styles.caixa}
                aria-label="Selecionar todos desta página"
                checked={todosMarcados}
                onChange={alternarTodos}
              />
              {cabeca('nome', 'Bairro')}
              <span className={styles.th}>Cidade</span>
              <span className={styles.th}>Grupo</span>
              {cabeca('valor', 'Frete')}
              {cabeca('prazo', 'Prazo')}
              {cabeca('pedidos', `Pedidos (${diasResumo} d)`)}
              <span className={styles.th}>Situação</span>
            </div>

            {visiveis.map((b) => {
              const s = situacaoDe(b)
              return (
                <div key={b.id} className={styles.linha} role="row" data-marcado={marcados.has(b.id) || undefined} data-apagado={s === 'desativado' || undefined}>
                  <input
                    type="checkbox"
                    className={`${styles.caixa} ${styles.aCaixa}`}
                    aria-label={`Selecionar ${b.nome}`}
                    checked={marcados.has(b.id)}
                    onChange={() => alternar(b.id)}
                  />
                  <span className={`${styles.celula} ${styles.aNome}`} data-forte>
                    {b.nome}
                  </span>
                  <span className={`${styles.celula} ${styles.aCidade}`} data-mudo>
                    {b.cidade}
                  </span>
                  <span className={`${styles.grupo} ${styles.aGrupo}`} title={b.grupo}>
                    {b.grupo}
                  </span>
                  <span className={`${styles.celula} ${styles.aFrete}`} data-rotulo="Frete" data-forte>
                    {formatarPreco(emCentavos(b.valor))}
                  </span>
                  <span className={`${styles.celula} ${styles.aPrazo}`} data-rotulo="Prazo">
                    {textoPrazo(b.prazoDias)}
                  </span>
                  <span className={`${styles.celula} ${styles.aPedidos}`} data-rotulo={`Pedidos nos últimos ${diasResumo} dias`}>
                    {b.pedidos}
                  </span>
                  <span className={`${styles.situacao} ${styles.aSituacao}`} data-situacao={s}>
                    {ROTULO_SITUACAO[s]}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {visiveis.length === 0 && (
          <p className={styles.vazio}>{bairros.length ? 'Nenhum bairro encontrado.' : 'Nenhum bairro cadastrado ainda.'}</p>
        )}

        <nav className={styles.rodape} aria-label="Páginas">
          <span>
            {filtrados.length} de {bairros.length} {bairros.length === 1 ? 'bairro' : 'bairros'}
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
    </>
  )
}
