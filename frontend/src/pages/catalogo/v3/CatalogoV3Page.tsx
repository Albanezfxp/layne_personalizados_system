import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BotaoCarrinho } from '../../../components/layout/BotaoCarrinho'
import { Logo } from '../../../components/layout/Logo'
import { RodapeLoja } from '../../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../../components/ui/AvisoFlutuante'
import { Icone } from '../../../components/ui/Icone'
import {
  CORES_DISPONIVEIS,
  FAIXAS_PRECO,
  ROTULO_DESTAQUE,
  categoriaDe,
  nomeCompleto,
  rotuloQuantidade,
} from '../../../features/products/catalogo'
import { ProdutoArte } from '../../../features/products/components/ProdutoArte'
import { SemResultados } from '../../../features/products/components/SemResultados'
import { SeletorOrdem } from '../../../features/products/components/SeletorOrdem'
import { estiloCor } from '../../../features/products/estiloCor'
import { CATEGORIAS, PRODUTOS } from '../../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../../features/products/useCarrinhoDemo'
import { useCatalogo } from '../../../features/products/useCatalogo'
import type { Produto } from '../../../types/produto'
import { formatarPreco } from '../../../utils/formatarPreco'
import { cx } from '../../../utils/texto'
import { SeletorPropostas } from '../SeletorPropostas'
import styles from './CatalogoV3.module.css'

interface CartaoProps {
  produto: Produto
  onPersonalizar: (produto: Produto) => void
  onAdicionar: (produto: Produto) => void
}

function CartaoV3({ produto, onPersonalizar, onAdicionar }: CartaoProps) {
  const idNome = `v3-nome-${produto.id}`
  const nome = nomeCompleto(produto)

  return (
    <li className={styles.item}>
      <article className={styles.card} aria-labelledby={idNome}>
        <div className={styles.midia}>
          {produto.destaque && (
            <span className={styles.selo} data-tipo={produto.destaque}>
              {ROTULO_DESTAQUE[produto.destaque]}
            </span>
          )}
          <ProdutoArte tipo={produto.arte} cor={produto.cores[0]} className={styles.arte} />
          {produto.personalizavel && (
            <button
              type="button"
              className={cx('btn btn-primario', styles.personalizar)}
              onClick={() => onPersonalizar(produto)}
            >
              <Icone nome="lapis" tamanho={16} className={styles.personalizarIcone} />
              Personalizar<span className="sr-only"> {nome}</span>
            </button>
          )}
        </div>
        <div className={styles.info}>
          <div className={styles.textos}>
            <p className={styles.categoria}>{categoriaDe(produto.categoria).nome}</p>
            <h3 id={idNome} className={styles.nome}>
              {produto.nome}
              {produto.capacidade && <span className={styles.capacidade}> {produto.capacidade}</span>}
            </h3>
            <p className={styles.preco}>{formatarPreco(produto.precoCentavos)}</p>
          </div>
          <button
            type="button"
            className="btn-icone btn-icone-escuro"
            onClick={() => onAdicionar(produto)}
            aria-label={`Adicionar ${nome} ao carrinho`}
            title="Adicionar ao carrinho"
          >
            <Icone nome="sacola" />
          </button>
        </div>
      </article>
    </li>
  )
}

export default function CatalogoV3Page() {
  const catalogo = useCatalogo(PRODUTOS)
  const carrinho = useCarrinhoDemo()
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)

  const faixaAtual =
    FAIXAS_PRECO.find((f) => f.min === catalogo.faixaPreco.min && f.max === catalogo.faixaPreco.max) ?? FAIXAS_PRECO[0]

  const ativos: Array<{ chave: string; rotulo: string; remover: () => void }> = [
    ...(catalogo.busca.trim()
      ? [{ chave: 'busca', rotulo: `“${catalogo.busca.trim()}”`, remover: () => catalogo.definirBusca('') }]
      : []),
    ...(catalogo.categoria
      ? [
          {
            chave: 'categoria',
            rotulo: categoriaDe(catalogo.categoria).nome,
            remover: () => catalogo.definirCategoria(null),
          },
        ]
      : []),
    ...catalogo.cores.map((idCor) => ({
      chave: `cor-${idCor}`,
      rotulo: CORES_DISPONIVEIS.find((c) => c.id === idCor)?.nome ?? idCor,
      remover: () => catalogo.alternarCor(idCor),
    })),
    ...(faixaAtual.id !== 'qualquer'
      ? [
          {
            chave: 'preco',
            rotulo: faixaAtual.rotulo,
            remover: () => catalogo.definirFaixaPreco({ min: null, max: null }),
          },
        ]
      : []),
  ]

  return (
    <div className={styles.pagina}>
      <title>Catálogo · Proposta 3, Sacola · Layne Personalizados</title>
      <a href="#produtos-v3" className="pular-conteudo">
        Pular para os produtos
      </a>
      <SeletorPropostas atual="v3" />

      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoInterno}>
          <Link to="/catalogo/v3" className={styles.marca} aria-label="Layne Personalizados, catálogo">
            <Logo className={styles.logo} />
          </Link>
          <BotaoCarrinho quantidade={carrinho.quantidade} onClick={carrinho.abrirCarrinho} />
        </div>
      </header>

      <main className={styles.principal}>
        <div className={styles.topo}>
          <div>
            <h1 className={styles.titulo}>Catálogo</h1>
            <p className={styles.contagem} aria-live="polite" aria-atomic="true">
              {rotuloQuantidade(catalogo.total)}
            </p>
          </div>
          <SeletorOrdem id="ordem-v3" valor={catalogo.ordem} onMudar={catalogo.definirOrdem} rotulo="Ordenar" />
        </div>

        <div className={styles.layout}>
          <aside className={styles.filtros} aria-label="Busca e filtros">
            <form role="search" className={styles.busca} onSubmit={(e: FormEvent) => e.preventDefault()}>
              <label htmlFor="busca-v3" className="sr-only">
                Buscar produtos
              </label>
              <Icone nome="busca" className={styles.buscaIcone} />
              <input
                id="busca-v3"
                type="search"
                value={catalogo.busca}
                onChange={(e) => catalogo.definirBusca(e.target.value)}
                placeholder="Buscar no catálogo"
                autoComplete="off"
                enterKeyHint="search"
              />
            </form>

            {ativos.length > 0 && (
              <div className={styles.ativos}>
                <p className={styles.ativosTitulo}>Filtrando por</p>
                <ul className={styles.ativosLista}>
                  {ativos.map((ativo) => (
                    <li key={ativo.chave}>
                      <button
                        type="button"
                        className={styles.ativo}
                        onClick={ativo.remover}
                        aria-label={`Remover filtro ${ativo.rotulo}`}
                      >
                        {ativo.rotulo}
                        <Icone nome="fechar" tamanho={14} />
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" className={styles.limparTudo} onClick={catalogo.limparFiltros}>
                  Limpar tudo
                </button>
              </div>
            )}

            <button
              type="button"
              className={styles.alternar}
              aria-expanded={filtrosAbertos}
              aria-controls="painel-filtros-v3"
              onClick={() => setFiltrosAbertos((aberto) => !aberto)}
            >
              <Icone nome="filtro" tamanho={18} />
              Filtros
              {catalogo.filtrosAtivos > 0 && <span className={styles.alternarQtd}>{catalogo.filtrosAtivos}</span>}
              <Icone nome="chevron-baixo" tamanho={18} className={styles.alternarSeta} />
            </button>

            <div id="painel-filtros-v3" className={styles.painel} data-aberto={filtrosAbertos}>
              <details className={styles.acordeao} open>
                <summary className={styles.resumo}>
                  Categoria
                  <Icone nome="chevron-baixo" tamanho={18} className={styles.resumoSeta} />
                </summary>
                <fieldset className={styles.opcoes}>
                  <legend className="sr-only">Categoria</legend>
                  <label className={styles.opcao}>
                    <input
                      type="radio"
                      name="categoria-v3"
                      checked={catalogo.categoria === null}
                      onChange={() => catalogo.definirCategoria(null)}
                    />
                    <span className={styles.opcaoTexto}>Todas</span>
                    <span className={styles.qtd}>{catalogo.totalGeral}</span>
                  </label>
                  {CATEGORIAS.map((categoria) => (
                    <label key={categoria.id} className={styles.opcao}>
                      <input
                        type="radio"
                        name="categoria-v3"
                        checked={catalogo.categoria === categoria.id}
                        onChange={() => catalogo.definirCategoria(categoria.id)}
                      />
                      <span className={styles.opcaoTexto}>{categoria.nome}</span>
                      <span className={styles.qtd}>{catalogo.contagemCategoria(categoria.id)}</span>
                    </label>
                  ))}
                </fieldset>
              </details>

              <details className={styles.acordeao} open>
                <summary className={styles.resumo}>
                  Cor
                  <Icone nome="chevron-baixo" tamanho={18} className={styles.resumoSeta} />
                </summary>
                <fieldset className={cx(styles.opcoes, styles.opcoesCores)}>
                  <legend className="sr-only">Cor</legend>
                  {CORES_DISPONIVEIS.map((cor) => (
                    <label key={cor.id} className={styles.opcao}>
                      <input
                        type="checkbox"
                        checked={catalogo.cores.includes(cor.id)}
                        onChange={() => catalogo.alternarCor(cor.id)}
                      />
                      <span
                        className={cx(styles.ponto, cor.translucida && styles.pontoTranslucido)}
                        style={estiloCor(cor)}
                        aria-hidden="true"
                      />
                      <span className={styles.opcaoTexto}>{cor.nome}</span>
                    </label>
                  ))}
                </fieldset>
              </details>

              <details className={styles.acordeao} open>
                <summary className={styles.resumo}>
                  Preço
                  <Icone nome="chevron-baixo" tamanho={18} className={styles.resumoSeta} />
                </summary>
                <fieldset className={styles.opcoes}>
                  <legend className="sr-only">Preço</legend>
                  {FAIXAS_PRECO.map((faixa) => (
                    <label key={faixa.id} className={styles.opcao}>
                      <input
                        type="radio"
                        name="preco-v3"
                        checked={faixaAtual.id === faixa.id}
                        onChange={() => catalogo.definirFaixaPreco({ min: faixa.min, max: faixa.max })}
                      />
                      <span className={styles.opcaoTexto}>{faixa.rotulo}</span>
                    </label>
                  ))}
                </fieldset>
              </details>
            </div>
          </aside>

          <section id="produtos-v3" tabIndex={-1} className={styles.resultados} aria-label="Produtos">
            {catalogo.total === 0 ? (
              <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} />
            ) : (
              <ul className={styles.grade}>
                {catalogo.resultado.map((produto) => (
                  <CartaoV3
                    key={produto.id}
                    produto={produto}
                    onPersonalizar={(p) => carrinho.personalizar(p)}
                    onAdicionar={(p) => carrinho.adicionarAoCarrinho(p)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      <RodapeLoja />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
