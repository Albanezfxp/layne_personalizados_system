import { memo, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { produtoDoItem } from '../../features/admin/produtoDoItem'
import { EdicaoProdutoPainel } from '../../features/admin/components/EdicaoProdutoPainel'
import { BuscaComFiltros } from '../../features/admin/components/BuscaComFiltros'
import { CampoBusca } from '../../features/admin/components/CampoBusca'
import { MenuEscolha } from '../../features/admin/components/MenuEscolha'
import { chaveDe, pendenciasDe, useProdutosPainel, type ProdutoPainel } from '../../features/admin/useProdutosPainel'
import { ImagemProduto } from '../../features/products/components/ImagemProduto'
import { ProdutoArte } from '../../features/products/components/ProdutoArte'
import { TODOS_PRODUTOS } from '../../features/products/mock/produtos'
import type { Aviso } from '../../features/products/useCarrinhoDemo'
import type { TipoArte } from '../../types/produto'
import { formatarPreco } from '../../utils/formatarPreco'
import { AnimatedNumber } from '../../components/ui/AnimatedNumber'
import styles from './ProdutosPage.module.css'

const POR_PAGINA = 7

/* Desempenho = vendas dos últimos 30 dias em relação ao produto que mais vendeu. */
type Desempenho = 'alto' | 'medio' | 'baixo'
const ROTULO_DESEMPENHO: Record<Desempenho, string> = {
  alto: 'Vende bem',
  medio: 'Regular',
  baixo: 'Parado',
}

function desempenhoDe(nota: number): Desempenho {
  if (nota >= 0.6) return 'alto'
  return nota >= 0.25 ? 'medio' : 'baixo'
}

const ORDENS = {
  vendidos: {
    rotulo: 'Mais vendidos',
    comparar: (a: ProdutoPainel, b: ProdutoPainel) => b.vendidos - a.vendidos,
  },
  nome: {
    rotulo: 'Nome (A–Z)',
    comparar: (a: ProdutoPainel, b: ProdutoPainel) => a.nome.localeCompare(b.nome, 'pt-BR'),
  },
  'menor-preco': {
    rotulo: 'Menor preço',
    comparar: (a: ProdutoPainel, b: ProdutoPainel) => a.precoCentavos - b.precoCentavos,
  },
  'maior-preco': {
    rotulo: 'Maior preço',
    comparar: (a: ProdutoPainel, b: ProdutoPainel) => b.precoCentavos - a.precoCentavos,
  },
  estoque: {
    rotulo: 'Menor estoque',
    // Sob demanda não tem limite: vai para o fim de "menor estoque".
    comparar: (a: ProdutoPainel, b: ProdutoPainel) =>
      (a.sobDemanda ? Infinity : a.estoque) - (b.sobDemanda ? Infinity : b.estoque) || 0,
  },
}
type Ordem = keyof typeof ORDENS

const EXIBICOES = {
  todos: { rotulo: 'Todos os produtos', filtrar: () => true },
  loja: { rotulo: 'Na loja', filtrar: (p: ProdutoPainel) => p.ativo },
  ocultos: {
    rotulo: 'Ocultos da loja',
    filtrar: (p: ProdutoPainel) => !p.ativo,
  },
  incompletos: {
    rotulo: 'Incompletos',
    filtrar: (p: ProdutoPainel) => pendenciasDe(p).length > 0,
  },
}
type Exibicao = keyof typeof EXIBICOES

function chaveValida<T extends object>(mapa: T, valor: string | null, padrao: keyof T): keyof T {
  return valor && valor in mapa ? (valor as keyof T) : padrao
}

/** "7 sem foto · 2 sem estoque": as faltas mais comuns primeiro. */
function contarFaltas(produtos: ProdutoPainel[]): string {
  const contagem = new Map<string, number>()
  for (const p of produtos) for (const f of pendenciasDe(p)) contagem.set(f, (contagem.get(f) ?? 0) + 1)
  return [...contagem]
    .sort((a, b) => b[1] - a[1])
    .map(([falta, n]) => `${n} ${falta}`)
    .join(' · ')
}

/* ---------- Peças ---------- */

const DO_CATALOGO_POR_SKU = new Map(TODOS_PRODUTOS.map((p) => [p.sku, p]))

/**
 * Produto do catálogo do site que corresponde à linha: pelo SKU (não muda quando a Layne renomeia)
 * e, nos produtos antigos sem SKU no catálogo, pelo nome.
 */
function doCatalogo(p: ProdutoPainel) {
  const porSku = p.sku ? DO_CATALOGO_POR_SKU.get(p.sku) : undefined
  if (porSku) return { produto: porSku, cor: porSku.cores[0] }
  return produtoDoItem({ productName: p.nome, variantName: null })
}

const Miniatura = memo(function Miniatura({ produto, tamanho }: { produto: ProdutoPainel; tamanho: number }) {
  const original = doCatalogo(produto)
  const cor = produto.variantes[0]?.cor
  return (
    <span className={styles.miniatura} style={{ width: tamanho, height: tamanho }} aria-hidden="true">
      {original ? (
        <ImagemProduto produto={original.produto} cor={original.cor} classNameArte={styles.desenho} />
      ) : (
        // Fora do catálogo do site: desenha a silhueta (artKey) na cor da primeira variante.
        <ProdutoArte
          tipo={produto.artKey as TipoArte}
          cor={{ id: cor?.slug ?? 'branco', nome: cor?.nome ?? 'Branco', hex: cor?.hex ?? '#FFFFFF' }}
          className={styles.desenho}
        />
      )}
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
      {nota > 0 && (
        <path d={arco} pathLength={100} className={styles.medidorCheio} strokeDasharray={`${nota * 100} 100`} />
      )}
    </svg>
  )
}

function Interruptor({
  ligado,
  rotulo,
  onAlternar,
  motivoBloqueio,
}: {
  ligado: boolean
  rotulo: string
  onAlternar: () => void
  /** Quando há, a chave fica desativada e o motivo aparece ao passar o mouse. */
  motivoBloqueio?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      className={styles.interruptor}
      onClick={onAlternar}
      disabled={Boolean(motivoBloqueio)}
      title={motivoBloqueio}
    >
      <span className={styles.bolinha} />
    </button>
  )
}

/**
 * Título de coluna que ordena a lista. Com duas ordens (preço), o segundo clique inverte;
 * a seta mostra a direção da ordem ativa.
 */
function BotaoColuna({
  rotulo,
  ordens,
  atual,
  onOrdenar,
  className,
}: {
  rotulo: string
  ordens: Ordem[]
  atual: Ordem
  onOrdenar: (ordem: Ordem) => void
  className?: string
}) {
  const ativa = ordens.includes(atual)
  const proxima = ativa && ordens.length > 1 ? ordens[(ordens.indexOf(atual) + 1) % ordens.length] : ordens[0]
  // Nome A–Z, menor estoque e menor preço sobem; mais vendidos e maior preço descem.
  const sobe = atual === 'nome' || atual === 'estoque' || atual === 'menor-preco'
  return (
    <span className={className}>
      <button
        type="button"
        className={styles.botaoColuna}
        aria-pressed={ativa}
        aria-label={`${rotulo}: ordenar por ${ORDENS[proxima].rotulo.toLowerCase()}`}
        onClick={() => onOrdenar(proxima)}
      >
        {rotulo}
        <svg
          className={styles.setaColuna}
          data-ativa={ativa || undefined}
          data-sobe={(ativa && sobe) || undefined}
          width="10"
          height="12"
          viewBox="0 0 10 12"
          aria-hidden="true"
        >
          <path d="M5 1l3.5 4h-7z" className={styles.setaCima} />
          <path d="M5 11l3.5-4h-7z" className={styles.setaBaixo} />
        </svg>
      </button>
    </span>
  )
}

/* ---------- Tela ---------- */

/**
 * Produtos: resumo do catálogo e lista com desempenho (vendas de 30 dias), estoque, preço e
 * a chave "Na loja". Busca, ordem, exibição e página ficam na URL.
 */
export default function ProdutosPage() {
  const [params, setParams] = useSearchParams()
  const { produtos, categorias, carregando, atualizando, erro, temDados, recarregar, alternarNaLoja, erroVitrine } =
    useProdutosPainel()
  const [avisoSalvo, setAvisoSalvo] = useState<string | null>(null)
  const editando = params.get('editar')
  const [avisoNaoSalvo, setAvisoNaoSalvo] = useState<Aviso | null>(null)
  useEffect(() => {
    if (!avisoNaoSalvo) return
    const fim = window.setTimeout(() => setAvisoNaoSalvo(null), 6000)
    return () => window.clearTimeout(fim)
  }, [avisoNaoSalvo])
  // No celular o resumo começa fechado, para os produtos aparecerem primeiro.
  const [resumoAberto, setResumoAberto] = useState(() => !window.matchMedia('(max-width: 700px)').matches)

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
    return {
      naLoja: produtos.filter((p) => p.ativo).length,
      campeao,
      completos: produtos.filter((p) => pendenciasDe(p).length === 0).length,
      faltas: contarFaltas(produtos),
      vendidos: produtos.reduce((t, p) => t + p.vendidos, 0),
      semEstoque: produtos.filter((p) => !p.sobDemanda && p.estoque === 0).length,
    }
  }, [produtos, maxVendidos])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return produtos
      .filter(EXIBICOES[exibicao].filtrar)
      .filter((p) => !termo || p.nome.toLowerCase().includes(termo) || (p.sku ?? '').toLowerCase().includes(termo))
      .sort(ORDENS[ordem].comparar)
  }, [produtos, busca, exibicao, ordem])

  /** Fecha a linha aberta e devolve o foco ao lápis dela (quem usa teclado não perde o lugar). */
  function fecharEdicao(chave: string) {
    atualizar({ editar: '' })
    requestAnimationFrame(() => document.getElementById(`editar-${chave}`)?.focus())
  }

  const ordenar = (valor: Ordem) => atualizar({ ordem: valor === 'vendidos' ? '' : valor, pagina: '' })

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  // Link de edição sem página (?editar=...): abre na página em que o produto está.
  const posicaoEditando = editando ? filtrados.findIndex((p) => chaveDe(p) === editando) : -1
  const paginaPadrao = posicaoEditando >= 0 ? Math.floor(posicaoEditando / POR_PAGINA) + 1 : 1
  const pagina = Math.min(Math.max(1, Number(params.get('pagina')) || paginaPadrao), paginas)
  const visiveis = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA)

  return (
    <>
      <title>Produtos · Painel Layne</title>

      <header className={styles.cabecalho}>
        <div className={styles.titulos}>
          <h1 className={styles.titulo}>Produtos</h1>
          <p className={styles.subtitulo}>Preço, estoque e o que aparece na loja.</p>
        </div>

        <div className={styles.ferramentas}>
<BuscaComFiltros
  busca={
    <CampoBusca
            rotulo="Nome ou SKU"
            valor={busca}
            onMudar={(valor) => atualizar({ busca: valor, pagina: '' })}
          />
  }
>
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
            icone="filtro"
            atual={exibicao}
            opcoes={Object.entries(EXIBICOES).map(([k, v]) => [k as Exibicao, v.rotulo])}
            onEscolher={(v) => atualizar({ ver: v === 'todos' ? '' : v, pagina: '' })}
            contagem={produtos.filter(EXIBICOES[exibicao].filtrar).length}
          />
</BuscaComFiltros>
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
                    <strong>{resumo.naLoja}</strong> de {produtos.length}{' '}
                    {produtos.length === 1 ? 'produto' : 'produtos'}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Mais vendido</dt>
                  <dd className={styles.numeroLinha}>
                    {resumo.campeao ? (
                      <>
                        <Miniatura produto={resumo.campeao} tamanho={32} />
                        <strong className={styles.campeao}>{resumo.campeao.nome}</strong>
                      </>
                    ) : (
                      <strong className={styles.campeao}>—</strong>
                    )}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Catálogo completo</dt>
                  <dd className={styles.numeroLinha}>
                    <Medidor nota={produtos.length ? resumo.completos / produtos.length : 0} largura={48} />
                    <span>
                      <strong><AnimatedNumber value={resumo.completos} /></strong> de {produtos.length}
                    </span>
                  </dd>
                  {resumo.faltas && (
                    <dd className={styles.faltas}>
                      <button
                        type="button"
                        className={styles.linkFaltas}
                        onClick={() => atualizar({ ver: 'incompletos', pagina: '' })}
                      >
                        {resumo.faltas}
                      </button>
                    </dd>
                  )}
                </div>
                <div className={styles.numero}>
                  <dt>Vendidos em 30 dias</dt>
                  <dd>
                    <strong><AnimatedNumber value={resumo.vendidos} /></strong>{' '}
                    {resumo.vendidos === 1 ? 'unidade' : 'unidades'}
                  </dd>
                </div>
                <div className={styles.numero}>
                  <dt>Sem estoque</dt>
                  <dd>
                    <strong data-alerta={resumo.semEstoque > 0 || undefined}><AnimatedNumber value={resumo.semEstoque} /></strong>{' '}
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
            <p className={styles.avisoSalvo} role="status" hidden={!avisoSalvo}>
              {avisoSalvo}
            </p>

            {visiveis.length === 0 ? (
              <p className={styles.vazio}>
                {produtos.length ? 'Nenhum produto encontrado.' : 'Nenhum produto cadastrado.'}
              </p>
            ) : (
              <>
                <div className={`${styles.linha} ${styles.cabecalhoLista}`} role="group" aria-label="Ordenar a lista">
                  <BotaoColuna rotulo="Produto" ordens={['nome']} atual={ordem} onOrdenar={ordenar} />
                  <BotaoColuna
                    rotulo="Desempenho"
                    ordens={['vendidos']}
                    atual={ordem}
                    onOrdenar={ordenar}
                    className={`${styles.colunaTopo} ${styles.colDesempenho} ${styles.topoDesempenho}`}
                  />
                  <BotaoColuna
                    rotulo="Estoque"
                    ordens={['estoque']}
                    atual={ordem}
                    onOrdenar={ordenar}
                    className={`${styles.colunaTopo} ${styles.colEstoque}`}
                  />
                  <BotaoColuna
                    rotulo="Preço"
                    ordens={['menor-preco', 'maior-preco']}
                    atual={ordem}
                    onOrdenar={ordenar}
                    className={`${styles.colunaTopo} ${styles.colPreco}`}
                  />
                  <span className={`${styles.colunaTopo} ${styles.colLoja} ${styles.topoTexto}`}>Na loja</span>
                  <span className={styles.topoAcoes}>
                    <span className={styles.oculto}>Ações</span>
                  </span>
                </div>
                <ul className={styles.lista}>
                  {visiveis.map((p) => {
                    const nota = notaDe(p)
                    const d = desempenhoDe(nota)
                    const naLoja = doCatalogo(p)
                    const chave = chaveDe(p)
                    const aberto = editando === chave
                    const idEdicao = `edicao-${chave}`
                    const situacaoEstoque = p.sobDemanda ? undefined : p.estoque === 0 ? 'esgotado' : p.estoque <= 10 ? 'baixo' : undefined
                    return (
                      <li key={chave} className={styles.linha} data-aberta={aberto || undefined}>
                        <div className={styles.produto}>
                          <Miniatura produto={p} tamanho={56} />
                          <div className={styles.produtoTextos}>
                            <p className={styles.nome}>{p.nome}</p>
                            <p className={styles.sku}>
                              {p.sku ?? p.slug}
                              {!p.noBanco && <span className={styles.seloCatalogo}>Só no catálogo</span>}
                            </p>
                            {pendenciasDe(p).length > 0 && (
                              <p className={styles.pendencia}>Falta: {pendenciasDe(p).map((x) => x.replace('sem ', '')).join(', ')}</p>
                            )}
                          </div>
                        </div>

                        <div className={`${styles.coluna} ${styles.colDesempenho}`}>
                          <p className={styles.rotulo}>
                            <span className={styles.soCelular}>Desempenho </span>
                            <span data-d={d}>{ROTULO_DESEMPENHO[d]}</span>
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
                          <p className={`${styles.rotulo} ${styles.soCelular}`}>Estoque</p>
                          <p className={styles.valor} data-estoque={situacaoEstoque}>
                            {p.sobDemanda ? 'Sob demanda' : `${p.estoque} un.`}
                          </p>
                        </div>

                        <div className={`${styles.coluna} ${styles.colPreco}`}>
                          <p className={`${styles.rotulo} ${styles.soCelular}`}>Preço</p>
                          <p className={styles.valor}>{formatarPreco(p.precoCentavos)}</p>
                        </div>

                        <div className={`${styles.coluna} ${styles.colLoja}`}>
                          <p className={`${styles.rotulo} ${styles.soCelular}`}>Na loja</p>
                          <Interruptor
                            ligado={p.ativo}
                            rotulo={`Mostrar ${p.nome} na loja`}
                            onAlternar={() => alternarNaLoja(p)}
                            motivoBloqueio={p.noBanco ? undefined : 'Salve o produto antes de mudar a vitrine'}
                          />
                        </div>

                        <div className={styles.acoes}>
                          <button
                            type="button"
                            id={`editar-${chave}`}
                            className={styles.icone}
                            aria-label={`Editar ${p.nome}`}
                            aria-expanded={aberto}
                            aria-controls={aberto ? idEdicao : undefined}
                            data-ativo={aberto || undefined}
                            onClick={() => {
                              setAvisoSalvo(null)
                              atualizar({ editar: aberto ? '' : chave })
                            }}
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

                        {aberto && (
                          <div className={styles.areaEdicao}>
                            <EdicaoProdutoPainel
                              key={chave}
                              id={idEdicao}
                              produto={p}
                              categorias={categorias}
                              onFechar={() => fecharEdicao(chave)}
                              onSalvo={(mensagem) => {
                                setAvisoSalvo(mensagem)
                                fecharEdicao(chave)
                              }}
                              onNaoSalvo={(nome) =>
                                setAvisoNaoSalvo({
                                  id: Date.now(),
                                  texto: `As alterações em "${nome}" não foram salvas.`,
                                  tom: 'warning',
                                })
                              }
                            />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </>
            )}

            <nav className={styles.paginacao} aria-label="Páginas">
              <button
                type="button"
                className={styles.botaoPagina}
                disabled={pagina <= 1}
                onClick={() =>
                  atualizar({
                    pagina: pagina - 1 > 1 ? String(pagina - 1) : '',
                  })
                }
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

      <AvisoFlutuante aviso={avisoNaoSalvo} />
    </>
  )
}
