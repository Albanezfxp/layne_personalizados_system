import { useRef, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BotaoCarrinho } from '../../../components/layout/BotaoCarrinho'
import { Logo } from '../../../components/layout/Logo'
import { RodapeLoja } from '../../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../../components/ui/AvisoFlutuante'
import { Icone } from '../../../components/ui/Icone'
import { categoriaDe, nomeCompleto, rotuloCores, rotuloQuantidade } from '../../../features/products/catalogo'
import { ProdutoArte } from '../../../features/products/components/ProdutoArte'
import { SemResultados } from '../../../features/products/components/SemResultados'
import { SeletorOrdem } from '../../../features/products/components/SeletorOrdem'
import { CATEGORIAS, CORES, PRODUTOS } from '../../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../../features/products/useCarrinhoDemo'
import { useCatalogo } from '../../../features/products/useCatalogo'
import type { Produto } from '../../../types/produto'
import { formatarPreco } from '../../../utils/formatarPreco'
import { rolarAte } from '../../../utils/rolagem'
import { cx } from '../../../utils/texto'
import { SeletorPropostas } from '../SeletorPropostas'
import styles from './CatalogoV1.module.css'

const POR_PAGINA = 8

interface CartaoProps {
  produto: Produto
  onPersonalizar: (produto: Produto) => void
  onAdicionar: (produto: Produto) => void
}

function CartaoV1({ produto, onPersonalizar, onAdicionar }: CartaoProps) {
  const idNome = `v1-nome-${produto.id}`
  const nome = nomeCompleto(produto)

  return (
    <li className={styles.item}>
      <article className={styles.card} aria-labelledby={idNome}>
        <div className={styles.midia}>
          <span className={styles.tag}>{categoriaDe(produto.categoria).nome}</span>
          <ProdutoArte tipo={produto.arte} cor={produto.cores[0]} className={styles.arte} />
        </div>
        <h3 id={idNome} className={styles.nome}>
          {produto.nome} {produto.capacidade && <span className={styles.capacidade}>{produto.capacidade}</span>}
        </h3>
        <p className={styles.meta}>{rotuloCores(produto.cores.length)}</p>
        <p className={styles.preco}>{formatarPreco(produto.precoCentavos)}</p>
        <div className={styles.acoes}>
          {produto.personalizavel ? (
            <>
              <button
                type="button"
                className={cx('btn btn-primario btn-compacto', styles.personalizar)}
                onClick={() => onPersonalizar(produto)}
              >
                Personalizar<span className="sr-only"> {nome}</span>
              </button>
              <button
                type="button"
                className={cx('btn-icone', styles.carrinho)}
                onClick={() => onAdicionar(produto)}
                aria-label={`Adicionar ${nome} ao carrinho`}
                title="Adicionar ao carrinho"
              >
                <Icone nome="sacola" />
              </button>
            </>
          ) : (
            <button
              type="button"
              className={cx('btn btn-secundario btn-compacto', styles.personalizar)}
              onClick={() => onAdicionar(produto)}
            >
              <Icone nome="sacola" tamanho={18} />
              Adicionar<span className="sr-only"> {nome} ao carrinho</span>
            </button>
          )}
        </div>
      </article>
    </li>
  )
}

interface PaginacaoProps {
  pagina: number
  total: number
  onIr: (pagina: number) => void
}

function Paginacao({ pagina, total, onIr }: PaginacaoProps) {
  return (
    <nav className={styles.paginacao} aria-label="Páginas do catálogo">
      <button type="button" className={styles.paginaSeta} onClick={() => onIr(pagina - 1)} disabled={pagina === 1}>
        <Icone nome="chevron-esquerda" tamanho={18} />
        Anterior
      </button>
      <ol className={styles.paginaLista}>
        {Array.from({ length: total }, (_, i) => i + 1).map((numero) => (
          <li key={numero}>
            <button
              type="button"
              className={styles.paginaNumero}
              aria-current={numero === pagina ? 'page' : undefined}
              aria-label={`Página ${numero}`}
              onClick={() => onIr(numero)}
            >
              {numero}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className={styles.paginaSeta} onClick={() => onIr(pagina + 1)} disabled={pagina === total}>
        Próxima
        <Icone nome="chevron-direita" tamanho={18} />
      </button>
    </nav>
  )
}

export default function CatalogoV1Page() {
  const catalogo = useCatalogo(PRODUTOS, { porPagina: POR_PAGINA })
  const carrinho = useCarrinhoDemo()
  const resultadosRef = useRef<HTMLElement>(null)

  const tituloResultados = catalogo.categoria ? categoriaDe(catalogo.categoria).nome : 'Todos os produtos'

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    rolarAte(resultadosRef.current)
  }

  function irParaPagina(numero: number) {
    catalogo.irParaPagina(numero)
    rolarAte(resultadosRef.current)
  }

  return (
    <div className={styles.pagina}>
      <title>Catálogo · Proposta 1, Vitrine · Layne Personalizados</title>
      <a href="#produtos-v1" className="pular-conteudo">
        Pular para os produtos
      </a>
      <SeletorPropostas atual="v1" />

      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoInterno}>
          <Link to="/catalogo/v1" className={styles.marca} aria-label="Layne Personalizados, catálogo">
            <Logo className={styles.logo} />
          </Link>
          <BotaoCarrinho quantidade={carrinho.quantidade} onClick={carrinho.abrirCarrinho} />
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="titulo-v1">
          <div className={styles.heroPainel}>
            <div className={styles.heroTexto}>
              <h1 id="titulo-v1" className={styles.heroTitulo}>
                Catálogo
              </h1>
              <p className={styles.heroLead}>
                Canecas, copos, xícaras e squeezes prontos para a sua arte. Escolha o produto e personalize aqui
                mesmo, pelo celular.
              </p>
              <form role="search" className={styles.busca} onSubmit={buscar}>
                <label htmlFor="busca-v1" className="sr-only">
                  Buscar produtos
                </label>
                <Icone nome="busca" className={styles.buscaIcone} />
                <input
                  id="busca-v1"
                  type="search"
                  value={catalogo.busca}
                  onChange={(e) => catalogo.definirBusca(e.target.value)}
                  placeholder="Caneca, copo, xícara…"
                  autoComplete="off"
                  enterKeyHint="search"
                />
                <button type="submit" className="btn btn-primario btn-compacto">
                  Buscar
                </button>
              </form>
            </div>
            <div className={styles.heroVitrine} aria-hidden="true">
              <ProdutoArte tipo="copo-termico" cor={CORES.azul} className={styles.heroArteLado} />
              <ProdutoArte tipo="caneca" cor={CORES.rosa} className={styles.heroArteCentro} />
              <ProdutoArte tipo="squeeze" cor={CORES.verde} className={styles.heroArteLado} />
            </div>
          </div>
        </section>

        <div className={styles.corpo}>
          <aside className={styles.lateral} aria-labelledby="categorias-v1">
            <h2 id="categorias-v1" className={styles.lateralTitulo}>
              Categorias
            </h2>
            <ul className={styles.lateralLista}>
              <li>
                <button
                  type="button"
                  className={styles.lateralItem}
                  aria-pressed={catalogo.categoria === null}
                  onClick={() => catalogo.definirCategoria(null)}
                >
                  Todos os produtos
                  <span className={styles.lateralQtd}>{catalogo.totalGeral}</span>
                </button>
              </li>
              {CATEGORIAS.map((categoria) => (
                <li key={categoria.id}>
                  <button
                    type="button"
                    className={styles.lateralItem}
                    aria-pressed={catalogo.categoria === categoria.id}
                    onClick={() => catalogo.definirCategoria(categoria.id)}
                  >
                    {categoria.nome}
                    <span className={styles.lateralQtd}>{catalogo.contagemCategoria(categoria.id)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section
            ref={resultadosRef}
            id="produtos-v1"
            tabIndex={-1}
            className={styles.resultados}
            aria-labelledby="resultados-v1"
          >
            <div className={styles.barra}>
              <div>
                <h2 id="resultados-v1" className={styles.resultadosTitulo}>
                  {tituloResultados}
                </h2>
                <p className={styles.contagem} aria-live="polite" aria-atomic="true">
                  {rotuloQuantidade(catalogo.total)}
                </p>
              </div>
              <SeletorOrdem id="ordem-v1" valor={catalogo.ordem} onMudar={catalogo.definirOrdem} />
            </div>

            <div className={styles.chips} role="group" aria-label="Categorias">
              <button
                type="button"
                className="chip"
                aria-pressed={catalogo.categoria === null}
                onClick={() => catalogo.definirCategoria(null)}
              >
                Todos
              </button>
              {CATEGORIAS.map((categoria) => (
                <button
                  key={categoria.id}
                  type="button"
                  className="chip"
                  aria-pressed={catalogo.categoria === categoria.id}
                  onClick={() => catalogo.definirCategoria(categoria.id)}
                >
                  {categoria.nome}
                </button>
              ))}
            </div>

            {catalogo.total === 0 ? (
              <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} className={styles.vazio} />
            ) : (
              <ul className={styles.grade}>
                {catalogo.itensPagina.map((produto) => (
                  <CartaoV1
                    key={produto.id}
                    produto={produto}
                    onPersonalizar={(p) => carrinho.personalizar(p)}
                    onAdicionar={(p) => carrinho.adicionarAoCarrinho(p)}
                  />
                ))}
              </ul>
            )}

            {catalogo.totalPaginas > 1 && (
              <Paginacao pagina={catalogo.pagina} total={catalogo.totalPaginas} onIr={irParaPagina} />
            )}
          </section>
        </div>
      </main>

      <RodapeLoja />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
