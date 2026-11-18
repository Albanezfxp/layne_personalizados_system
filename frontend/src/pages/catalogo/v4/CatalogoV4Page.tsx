import { Link } from 'react-router-dom'
import { Logo } from '../../../components/layout/Logo'
import { RodapeLoja } from '../../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../../components/ui/AvisoFlutuante'
import { Icone } from '../../../components/ui/Icone'
import { ROTULO_DESTAQUE, nomeCompleto, rotuloQuantidade } from '../../../features/products/catalogo'
import { ProdutoArte } from '../../../features/products/components/ProdutoArte'
import { SemResultados } from '../../../features/products/components/SemResultados'
import { SeletorOrdem } from '../../../features/products/components/SeletorOrdem'
import { CATEGORIAS, PRODUTOS } from '../../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../../features/products/useCarrinhoDemo'
import { useCatalogo } from '../../../features/products/useCatalogo'
import type { Produto } from '../../../types/produto'
import { formatarPreco } from '../../../utils/formatarPreco'
import { SeletorPropostas } from '../SeletorPropostas'
import styles from './CatalogoV4.module.css'

interface CelulaProps {
  produto: Produto
  onPersonalizar: (produto: Produto) => void
  onAdicionar: (produto: Produto) => void
}

function CelulaProduto({ produto, onPersonalizar, onAdicionar }: CelulaProps) {
  const idNome = `v4-nome-${produto.id}`
  const nome = nomeCompleto(produto)

  return (
    <li className={styles.celula}>
      <article className={styles.produto} aria-labelledby={idNome}>
        <div className={styles.topoCelula}>
          <span className={styles.sku}>{produto.sku}</span>
          {produto.destaque && <span className={styles.destaque}>{ROTULO_DESTAQUE[produto.destaque]}</span>}
        </div>
        <ProdutoArte tipo={produto.arte} cor={produto.cores[0]} className={styles.arte} />
        <h3 id={idNome} className={styles.nome}>
          {produto.nome}
          {produto.capacidade && <span className={styles.capacidade}>{produto.capacidade}</span>}
        </h3>
        <p className={styles.preco}>{formatarPreco(produto.precoCentavos)}</p>
        <div className={styles.acoes}>
          {produto.personalizavel && (
            <button type="button" className={styles.personalizar} onClick={() => onPersonalizar(produto)}>
              Personalizar<span className="sr-only"> {nome}</span>
            </button>
          )}
          <button type="button" className={styles.adicionar} onClick={() => onAdicionar(produto)}>
            Adicionar ao carrinho<span className="sr-only">: {nome}</span>
          </button>
        </div>
      </article>
    </li>
  )
}

export default function CatalogoV4Page() {
  const catalogo = useCatalogo(PRODUTOS)
  const carrinho = useCarrinhoDemo()

  return (
    <div className={styles.pagina}>
      <title>Catálogo · Proposta 4, Tipográfica · Layne Personalizados</title>
      <a href="#produtos-v4" className="pular-conteudo">
        Pular para os produtos
      </a>
      <SeletorPropostas atual="v4" />

      <header className={styles.cabecalho}>
        <Link to="/catalogo/v4" className={styles.marca} aria-label="Layne Personalizados, catálogo">
          <Logo className={styles.logo} />
        </Link>
        <button
          type="button"
          className={styles.carrinho}
          onClick={carrinho.abrirCarrinho}
          aria-label={`Carrinho, ${carrinho.quantidade} ${carrinho.quantidade === 1 ? 'item' : 'itens'}`}
        >
          Carrinho
          <span key={carrinho.quantidade} className={styles.carrinhoQtd} aria-hidden="true">
            {carrinho.quantidade}
          </span>
        </button>
      </header>

      <main>
        <section className={styles.abertura} aria-labelledby="titulo-v4">
          <h1 id="titulo-v4" className={styles.titulo}>
            todos os produtos
            <span className={styles.tituloQtd} aria-hidden="true">
              {catalogo.total}
            </span>
          </h1>
          <p className={styles.lead}>Canecas, copos, xícaras e squeezes, prontos para receber a sua arte.</p>
        </section>

        <div className={styles.controles}>
          <form role="search" className={styles.busca} onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="busca-v4" className="sr-only">
              Buscar produtos
            </label>
            <Icone nome="busca" tamanho={18} className={styles.buscaIcone} />
            <input
              id="busca-v4"
              type="search"
              value={catalogo.busca}
              onChange={(e) => catalogo.definirBusca(e.target.value)}
              placeholder="buscar"
              autoComplete="off"
              enterKeyHint="search"
            />
          </form>

          <div className={styles.categorias} role="group" aria-label="Categorias">
            <button
              type="button"
              className={styles.categoria}
              aria-pressed={catalogo.categoria === null}
              onClick={() => catalogo.definirCategoria(null)}
            >
              todos<sup className={styles.sobrescrito}>{catalogo.totalGeral}</sup>
            </button>
            {CATEGORIAS.map((categoria) => (
              <button
                key={categoria.id}
                type="button"
                className={styles.categoria}
                aria-pressed={catalogo.categoria === categoria.id}
                onClick={() => catalogo.definirCategoria(categoria.id)}
              >
                {categoria.nome.toLowerCase()}
                <sup className={styles.sobrescrito}>{catalogo.contagemCategoria(categoria.id)}</sup>
              </button>
            ))}
          </div>

          <SeletorOrdem
            id="ordem-v4"
            valor={catalogo.ordem}
            onMudar={catalogo.definirOrdem}
            rotulo="ordenar"
            className={styles.ordem}
          />
        </div>

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {rotuloQuantidade(catalogo.total)}
        </p>

        <section id="produtos-v4" tabIndex={-1} className={styles.resultados} aria-label="Produtos">
          {catalogo.total === 0 ? (
            <div className={styles.vazio}>
              <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} />
            </div>
          ) : (
            <ul className={styles.grade}>
              {catalogo.resultado.map((produto) => (
                <CelulaProduto
                  key={produto.id}
                  produto={produto}
                  onPersonalizar={(p) => carrinho.personalizar(p)}
                  onAdicionar={(p) => carrinho.adicionarAoCarrinho(p)}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      <RodapeLoja className={styles.rodape} />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
