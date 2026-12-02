import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { produtoDoItem } from '../../features/admin/produtoDoItem'
import { useProdutosPainel, type ProdutoPainel } from '../../features/admin/useProdutosPainel'
import { ImagemProduto } from '../../features/products/components/ImagemProduto'
import { formatarPreco } from '../../utils/formatarPreco'
import styles from './ProdutosPage.module.css'

const POR_PAGINA = 7

/* Desempenho = vendas dos últimos 30 dias em relação ao produto que mais vendeu. */
type Desempenho = 'alto' | 'medio' | 'baixo'
const ROTULO_DESEMPENHO: Record<Desempenho, string> = { alto: 'Vende bem', medio: 'Regular', baixo: 'Parado' }

function desempenhoDe(nota: number): Desempenho {
  if (nota >= 0.6) return 'alto'
  return nota >= 0.25 ? 'medio' : 'baixo'
}

const ORDENS = {
  vendidos: { rotulo: 'Mais vendidos', comparar: (a: ProdutoPainel, b: ProdutoPainel) => b.vendidos - a.vendidos },
  nome: { rotulo: 'Nome (A–Z)', comparar: (a: ProdutoPainel, b: ProdutoPainel) => a.nome.localeCompare(b.nome, 'pt-BR') },
  'menor-preco': { rotulo: 'Menor preço', comparar: (a: ProdutoPainel, b: ProdutoPainel) => a.precoCentavos - b.precoCentavos },
  'maior-preco': { rotulo: 'Maior preço', comparar: (a: ProdutoPainel, b: ProdutoPainel) => b.precoCentavos - a.precoCentavos },
  estoque: { rotulo: 'Menor estoque', comparar: (a: ProdutoPainel, b: ProdutoPainel) => a.estoque - b.estoque },
}
type Ordem = keyof typeof ORDENS

const EXIBICOES = {
  todos: { rotulo: 'Todos os produtos', filtrar: () => true },
  loja: { rotulo: 'Na loja', filtrar: (p: ProdutoPainel) => p.ativo },
  ocultos: { rotulo: 'Ocultos da loja', filtrar: (p: ProdutoPainel) => !p.ativo },
}
type Exibicao = keyof typeof EXIBICOES

function chaveValida<T extends object>(mapa: T, valor: string | null, padrao: keyof T): keyof T {
  return valor && valor in mapa ? (valor as keyof T) : padrao
}

/* ---------- Peças ---------- */

const Miniatura = memo(function Miniatura({ nome, tamanho }: { nome: string; tamanho: number }) {
  const original = produtoDoItem({ productName: nome, variantName: null })
  return (
    <span className={styles.miniatura} style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      {original && <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.desenho} />}
    </span>
  )
})

/** Arco do desempenho: trilho cinza e a parte cheia em verde (0 a 1). */
function Medidor({ nota, largura = 60, rotulo }: { nota: number; largura?: number; rotulo?: string }) {
  const arco = 'M6 30a24 24 0 0 1 48 0'
  return (
    <svg
      className={styles.medidor}
      width={largura}
      height={(largura * 34) / 60}
      viewBox="0 0 60 34"
      role={rotulo ? 'img' : undefined}
      aria-label={rotulo}
      aria-hidden={rotulo ? undefined : true}
    >
      <path d={arco} pathLength={100} className={styles.medidorTrilho} />
      {nota > 0 && <path d={arco} pathLength={100} className={styles.medidorCheio} strokeDasharray={`${nota * 100} 100`} />}
    </svg>
  )
}

function Interruptor({ ligado, rotulo, onAlternar }: { ligado: boolean; rotulo: string; onAlternar: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={rotulo} className={styles.interruptor} onClick={onAlternar}>
      <span className={styles.bolinha} />
    </button>
  )
}

/** Botão que abre uma lista curta de opções (ordenação, exibição). */
function MenuEscolha<T extends string>({
  rotulo,
  conteudo,
  opcoes,
  atual,
  onEscolher,
}: {
  rotulo: string
  conteudo: ReactNode
  opcoes: Array<[T, string]>
  atual: T
  onEscolher: (valor: T) => void
}) {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const idLista = useId()

  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false)
    }
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAberto(false)
      raiz.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', fora)
    raiz.current?.addEventListener('keydown', tecla)
    const el = raiz.current
    return () => {
      document.removeEventListener('pointerdown', fora)
      el?.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <div className={styles.menu} ref={raiz}>
      <button
        type="button"
        className={styles.botaoClaro}
        aria-label={rotulo}
        aria-expanded={aberto}
        aria-controls={idLista}
        onClick={() => setAberto(!aberto)}
      >
        {conteudo}
      </button>
      {aberto && (
        <ul id={idLista} className={styles.menuLista} aria-label={rotulo}>
          {opcoes.map(([valor, texto]) => (
            <li key={valor}>
              <button
                type="button"
                aria-pressed={valor === atual}
                className={styles.menuOpcao}
                onClick={() => {
                  onEscolher(valor)
                  setAberto(false)
                }}
              >
                {texto}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ---------- Tela ---------- */

/**
 * Produtos: resumo do catálogo e lista com desempenho (vendas de 30 dias), estoque, preço e
 * a chave "Na loja". Busca, ordem, exibição e página ficam na URL.
 */
export default function ProdutosPage() {
  const [params, setParams] = useSearchParams()
  const { produtos, carregando, atualizando, erro, temDados, recarregar, alternarNaLoja, erroVitrine } = useProdutosPainel()
  const [resumoAberto, setResumoAberto] = useState(true)
  const idBusca = useId()

  const busca = params.get('busca') ?? ''
  const ordem = chaveValida(ORDENS, params.get('ordem'), 'vendidos') as Ordem
  const exibicao = chaveValida(EXIBICOES, params.get('ver'), 'todos') as Exibicao

  function atualizar(mudancas: Record<string, string>) {
    const novo = new URLSearchParams(params)
    for (const [chave, valor] of Object.entries(mudancas)) {
      if (valor) novo.set(chave, valor)
      else novo.delete(chave)
    }
    setParams(novo, { replace: true })
  }

  const maxVendidos = useMemo(() => Math.max(0, ...produtos.map((p) => p.vendidos)), [produtos])
  const notaDe = (p: ProdutoPainel) => (maxVendidos ? p.vendidos / maxVendidos : 0)

  const resumo = useMemo(() => {
    const campeao = maxVendidos ? produtos.find((p) => p.vendidos === maxVendidos) : undefined
    const media = produtos.length && maxVendidos ? produtos.reduce((t, p) => t + p.vendidos / maxVendidos, 0) / produtos.length : 0
    return {
      naLoja: produtos.filter((p) => p.ativo).length,
      campeao,
      media,
      vendidos: produtos.reduce((t, p) => t + p.vendidos, 0),
      semEstoque: produtos.filter((p) => p.estoque === 0).length,
    }
  }, [produtos, maxVendidos])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return produtos
      .filter(EXIBICOES[exibicao].filtrar)
      .filter((p) => !termo || p.nome.toLowerCase().includes(termo) || (p.sku ?? '').toLowerCase().includes(termo))
      .sort(ORDENS[ordem].comparar)
  }, [produtos, busca, exibicao, ordem])

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const pagina = Math.min(Math.max(1, Number(params.get('pagina')) || 1), paginas)
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  const rotuloGeral = !maxVendidos ? 'Sem vendas' : resumo.media > 0.5 ? 'Bom' : resumo.media > 0.25 ? 'Regular' : 'Fraco'

  return (
    <>
      <title>Produtos · Painel Layne</title>

      <header className={styles.cabecalho}>
        <div className={styles.titulos}>
          <h1 className={styles.titulo}>Produtos</h1>
          <p className={styles.subtitulo}>Preço, estoque e o que aparece na loja.</p>
        </div>

        <div className={styles.ferramentas}>
          <form className={styles.busca} role="search" onSubmit={(e) => e.preventDefault()}>
            <label htmlFor={idBusca} className={styles.oculto}>
              Buscar produto
            </label>
            <svg className={styles.buscaIcone} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
            </svg>
            <input
              id={idBusca}
              type="search"
              className={styles.buscaCampo}
              placeholder="Nome ou SKU"
              value={busca}
              onChange={(e) => atualizar({ busca: e.target.value, pagina: '' })}
              autoComplete="off"
            />
          </form>

          <MenuEscolha
            rotulo="Ordenar produtos"
            atual={ordem}
            opcoes={Object.entries(ORDENS).map(([k, v]) => [k as Ordem, v.rotulo])}
            onEscolher={(v) => atualizar({ ordem: v === 'vendidos' ? '' : v, pagina: '' })}
            conteudo={
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 6h16M7 12h10M10 18h4" />
                </svg>
                Ordenar
              </>
            }
          />

          <MenuEscolha
            rotulo="Quais produtos mostrar"
            atual={exibicao}
            opcoes={Object.entries(EXIBICOES).map(([k, v]) => [k as Exibicao, v.rotulo])}
            onEscolher={(v) => atualizar({ ver: v === 'todos' ? '' : v, pagina: '' })}
            conteudo={
              <>
                {EXIBICOES[exibicao].rotulo}
                <span className={styles.contagem}>{produtos.filter(EXIBICOES[exibicao].filtrar).length}</span>
              </>
            }
          />

          <button type="button" className={styles.botaoEscuro} disabled title="O cadastro de produto é a próxima etapa">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Novo produto
          </button>
        </div>
      </header>

      {!temDados && carregando && <CarregandoGota texto="Carregando os produtos" />}

      {!temDados && erro && (
        <div className={styles.estado} role="alert">
          <p>Não deu para carregar os produtos.</p>
          <button type="button" onClick={recarregar}>
            Tentar de novo
          </button>
        </div>
      )}

      {temDados && (
        <>
          <section className={styles.card} aria-labelledby="titulo-resumo" aria-busy={atualizando}>
            <button
              type="button"
              className={styles.resumoTopo}
              aria-expanded={resumoAberto}
              aria-controls="numeros-resumo"
              onClick={() => setResumoAberto(!resumoAberto)}
            >
              <h2 id="titulo-resumo" className={styles.resumoTitulo}>
                Resumo do catálogo
              </h2>
              <svg className={styles.seta} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 15l6-6 6 6" />
              </svg>
            </button>

            {resumoAberto && (
              <dl id="numeros-resumo" className={styles.numeros}>
                <div className={styles.numero}>
                  <dt>Na loja</dt>
                  <dd>
                    <strong>{resumo.naLoja}</strong> de {produtos.length} {produtos.length === 1 ? 'produto' : 'produtos'}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Mais vendido</dt>
                  <dd className={styles.numeroLinha}>
                    {resumo.campeao ? (
                      <>
                        <Miniatura nome={resumo.campeao.nome} tamanho={32} />
                        <strong className={styles.campeao}>{resumo.campeao.nome}</strong>
                      </>
                    ) : (
                      <strong className={styles.campeao}>—</strong>
                    )}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Desempenho geral</dt>
                  <dd className={styles.numeroLinha}>
                    <Medidor nota={resumo.media} largura={48} />
                    <strong>{rotuloGeral}</strong>
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Vendidos em 30 dias</dt>
                  <dd>
                    <strong>{resumo.vendidos.toLocaleString('pt-BR')}</strong> {resumo.vendidos === 1 ? 'unidade' : 'unidades'}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Sem estoque</dt>
                  <dd>
                    <strong data-alerta={resumo.semEstoque > 0 || undefined}>{resumo.semEstoque}</strong>{' '}
                    {resumo.semEstoque === 1 ? 'produto' : 'produtos'}
                  </dd>
                </div>
              </dl>
            )}
          </section>

          <section className={styles.card} aria-label="Lista de produtos" aria-busy={atualizando}>
            {erroVitrine && (
              <p className={styles.erroVitrine} role="alert">
                {erroVitrine}
              </p>
            )}

            {visiveis.length === 0 ? (
              <p className={styles.vazio}>{produtos.length ? 'Nenhum produto encontrado.' : 'Nenhum produto cadastrado.'}</p>
            ) : (
              <ul className={styles.lista}>
                {visiveis.map((p) => {
                  const nota = notaDe(p)
                  const d = desempenhoDe(nota)
                  const naLoja = produtoDoItem({ productName: p.nome, variantName: null })
                  const situacaoEstoque = p.estoque === 0 ? 'esgotado' : p.estoque <= 10 ? 'baixo' : undefined
                  return (
                    <li key={p.id} className={styles.linha}>
                      <div className={styles.produto}>
                        <Miniatura nome={p.nome} tamanho={56} />
                        <div className={styles.produtoTextos}>
                          <p className={styles.nome}>{p.nome}</p>
                          <p className={styles.sku}>{p.sku ?? p.slug}</p>
                        </div>
                      </div>

                      <div className={`${styles.coluna} ${styles.colDesempenho}`}>
                        <p className={styles.rotulo}>
                          Desempenho <span data-d={d}>{ROTULO_DESEMPENHO[d]}</span>
                        </p>
                        <p className={styles.valor}>
                          <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
                          </svg>
                          {p.vendidos} {p.vendidos === 1 ? 'vendido' : 'vendidos'}
                        </p>
                      </div>

                      <div className={styles.colMedidor}>
                        <Medidor nota={nota} rotulo={`Desempenho: ${ROTULO_DESEMPENHO[d]}`} />
                      </div>

                      <div className={`${styles.coluna} ${styles.colEstoque}`}>
                        <p className={styles.rotulo}>Estoque</p>
                        <p className={styles.valor} data-estoque={situacaoEstoque}>
                          {p.estoque} un.
                        </p>
                      </div>

                      <div className={`${styles.coluna} ${styles.colPreco}`}>
                        <p className={styles.rotulo}>Preço</p>
                        <p className={styles.valor}>{formatarPreco(p.precoCentavos)}</p>
                      </div>

                      <div className={`${styles.coluna} ${styles.colLoja}`}>
                        <p className={styles.rotulo}>Na loja</p>
                        <Interruptor ligado={p.ativo} rotulo={`Mostrar ${p.nome} na loja`} onAlternar={() => alternarNaLoja(p)} />
                      </div>

                      <div className={styles.acoes}>
                        <button
                          type="button"
                          className={styles.icone}
                          disabled
                          aria-label={`Editar ${p.nome}`}
                          title="A edição do produto é a próxima etapa"
                        >
                          <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
                          </svg>
                        </button>
                        {naLoja && p.ativo ? (
                          <Link
                            to={`/produto/${naLoja.produto.id}`}
                            target="_blank"
                            className={styles.icone}
                            aria-label={`Ver ${p.nome} na loja (abre em outra aba)`}
                          >
                            <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
                              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </Link>
                        ) : (
                          <span className={styles.iconeVazio} aria-hidden="true" />
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            <nav className={styles.paginacao} aria-label="Páginas">
              <button
                type="button"
                className={styles.botaoPagina}
                disabled={pagina <= 1}
                onClick={() => atualizar({ pagina: pagina - 1 > 1 ? String(pagina - 1) : '' })}
              >
                Anterior
              </button>
              <span aria-live="polite">
                Página {pagina} de {paginas}
              </span>
              <button
                type="button"
                className={styles.botaoPagina}
                disabled={pagina >= paginas}
                onClick={() => atualizar({ pagina: String(pagina + 1) })}
              >
                Próxima
              </button>
            </nav>
          </section>
        </>
      )}
    </>
  )
}
