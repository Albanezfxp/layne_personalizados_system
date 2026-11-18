import { useId, useRef, useState, type FormEvent, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { BotaoCarrinho } from '../../../components/layout/BotaoCarrinho'
import { Logo } from '../../../components/layout/Logo'
import { RodapeLoja } from '../../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../../components/ui/AvisoFlutuante'
import { Icone, type NomeIcone } from '../../../components/ui/Icone'
import {
  CORES_DISPONIVEIS,
  LIMITES_PRECO,
  ROTULO_DESTAQUE,
  categoriaDe,
  nomeCompleto,
  rotuloQuantidade,
} from '../../../features/products/catalogo'
import { ProdutoArte } from '../../../features/products/components/ProdutoArte'
import { SemResultados } from '../../../features/products/components/SemResultados'
import { SeletorOrdem } from '../../../features/products/components/SeletorOrdem'
import { Swatches } from '../../../features/products/components/Swatches'
import { estiloCor } from '../../../features/products/estiloCor'
import { CATEGORIAS, CORES, PRODUTOS } from '../../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../../features/products/useCarrinhoDemo'
import { useCatalogo, type Catalogo } from '../../../features/products/useCatalogo'
import type { CorProduto, Produto } from '../../../types/produto'
import { formatarPreco } from '../../../utils/formatarPreco'
import { rolarAte } from '../../../utils/rolagem'
import { cx } from '../../../utils/texto'
import { SeletorPropostas } from '../SeletorPropostas'
import styles from './CatalogoV2.module.css'

const PRATELEIRA = [CORES.rosa, CORES.roxo, CORES.azul, CORES.verde, CORES.amarelo, CORES.branco, CORES.preto]

const BENEFICIOS: Array<{ icone: NomeIcone; titulo: string; texto: string }> = [
  { icone: 'cartao', titulo: 'Pix ou cartão', texto: 'Pagamento online, direto no site.' },
  { icone: 'caminhao', titulo: 'Envio ou retirada', texto: 'Você escolhe ao fechar o pedido.' },
  { icone: 'aprovar', titulo: 'Aprovação de arte', texto: 'Se quiser, você aprova antes de imprimirmos.' },
  { icone: 'mensagem', titulo: 'Dúvidas?', texto: 'Fale com a gente pelo WhatsApp.' },
]

/** Painel de filtros: renderizado na lateral (desktop) e na folha inferior (celular). */
function PainelFiltros({ catalogo }: { catalogo: Catalogo }) {
  const id = useId()
  const valorPreco = catalogo.faixaPreco.max ?? LIMITES_PRECO.max

  function mudarPreco(valor: number) {
    catalogo.definirFaixaPreco({ min: null, max: valor >= LIMITES_PRECO.max ? null : valor })
  }

  return (
    <div className={styles.painel}>
      <fieldset className={styles.grupo}>
        <legend className={styles.grupoTitulo}>Cor</legend>
        <ul className={styles.cores}>
          {CORES_DISPONIVEIS.map((cor) => (
            <li key={cor.id}>
              <label className={styles.opcaoCor}>
                <input
                  type="checkbox"
                  className={styles.checkOculto}
                  checked={catalogo.cores.includes(cor.id)}
                  onChange={() => catalogo.alternarCor(cor.id)}
                />
                <span
                  className={cx(styles.ponto, cor.translucida && styles.pontoTranslucido)}
                  style={estiloCor(cor)}
                  aria-hidden="true"
                >
                  <Icone nome="check" tamanho={14} className={styles.pontoCheck} />
                </span>
                {cor.nome}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className={styles.grupo}>
        <label htmlFor={`${id}-preco`} className={styles.grupoTitulo}>
          Preço
        </label>
        <p className={styles.precoValor}>
          {catalogo.faixaPreco.max === null ? 'Qualquer valor' : `Até ${formatarPreco(valorPreco)}`}
        </p>
        <input
          id={`${id}-preco`}
          type="range"
          className={styles.faixa}
          min={LIMITES_PRECO.min}
          max={LIMITES_PRECO.max}
          step={500}
          value={valorPreco}
          onChange={(e) => mudarPreco(Number(e.target.value))}
          aria-valuetext={`Até ${formatarPreco(valorPreco)}`}
        />
        <div className={styles.precoLimites} aria-hidden="true">
          <span>{formatarPreco(LIMITES_PRECO.min)}</span>
          <span>{formatarPreco(LIMITES_PRECO.max)}</span>
        </div>
      </div>

      <fieldset className={styles.grupo}>
        <legend className={styles.grupoTitulo}>Tipo</legend>
        <label className={styles.opcao}>
          <input
            type="checkbox"
            checked={catalogo.apenasPersonalizaveis}
            onChange={(e) => catalogo.definirApenasPersonalizaveis(e.target.checked)}
          />
          Só personalizáveis
        </label>
      </fieldset>
    </div>
  )
}

interface CartaoProps {
  produto: Produto
  onPersonalizar: (produto: Produto) => void
  onAdicionar: (produto: Produto, cor: CorProduto) => void
}

function CartaoV2({ produto, onPersonalizar, onAdicionar }: CartaoProps) {
  const [cor, setCor] = useState(produto.cores[0])
  const idNome = `v2-nome-${produto.id}`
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
          <ProdutoArte tipo={produto.arte} cor={cor} className={styles.arte} />
        </div>
        <div className={styles.info}>
          <p className={styles.categoria}>{categoriaDe(produto.categoria).nome}</p>
          <h3 id={idNome} className={styles.nome}>
            {produto.nome} {produto.capacidade && <span className={styles.capacidade}>{produto.capacidade}</span>}
          </h3>
          <div className={styles.linhaPreco}>
            <p className={styles.preco}>{formatarPreco(produto.precoCentavos)}</p>
            <button
              type="button"
              className="btn-icone"
              onClick={() => onAdicionar(produto, cor)}
              aria-label={`Adicionar ${nome}, cor ${cor.nome.toLowerCase()}, ao carrinho`}
              title="Adicionar ao carrinho"
            >
              <Icone nome="sacola" />
            </button>
          </div>
          <Swatches
            cores={produto.cores}
            rotulo={`Cor de ${nome}`}
            selecionada={cor.id}
            onSelecionar={setCor}
            className={styles.swatches}
          />
          <div className={styles.acoes}>
            {produto.personalizavel ? (
              <button type="button" className="btn btn-primario btn-compacto btn-bloco" onClick={() => onPersonalizar(produto)}>
                Personalizar<span className="sr-only"> {nome}</span>
              </button>
            ) : (
              <p className={styles.semPersonalizacao}>Item sem personalização</p>
            )}
          </div>
        </div>
      </article>
    </li>
  )
}

export default function CatalogoV2Page() {
  const catalogo = useCatalogo(PRODUTOS)
  const carrinho = useCarrinhoDemo()
  const resultadosRef = useRef<HTMLElement>(null)
  const folhaRef = useRef<HTMLDialogElement>(null)

  const tituloResultados = catalogo.categoria ? categoriaDe(catalogo.categoria).nome : 'Todos os produtos'

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    rolarAte(resultadosRef.current)
  }

  function verCanecas() {
    catalogo.definirCategoria('canecas')
    rolarAte(resultadosRef.current)
  }

  const abrirFiltros = () => folhaRef.current?.showModal()
  const fecharFiltros = () => folhaRef.current?.close()

  function cliqueNaFolha(evento: MouseEvent<HTMLDialogElement>) {
    // Clique no fundo escurecido (fora do conteúdo) fecha a folha.
    if (evento.target === evento.currentTarget) fecharFiltros()
  }

  return (
    <div className={styles.pagina}>
      <title>Catálogo · Proposta 2, Filtros · Layne Personalizados</title>
      <a href="#produtos-v2" className="pular-conteudo">
        Pular para os produtos
      </a>
      <SeletorPropostas atual="v2" />

      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoInterno}>
          <Link to="/catalogo/v2" className={styles.marca} aria-label="Layne Personalizados, catálogo">
            <Logo className={styles.logo} />
          </Link>
          <form role="search" className={styles.busca} onSubmit={buscar}>
            <label htmlFor="busca-v2" className="sr-only">
              Buscar produtos
            </label>
            <Icone nome="busca" className={styles.buscaIcone} />
            <input
              id="busca-v2"
              type="search"
              value={catalogo.busca}
              onChange={(e) => catalogo.definirBusca(e.target.value)}
              placeholder="O que você quer personalizar?"
              autoComplete="off"
              enterKeyHint="search"
            />
          </form>
          <BotaoCarrinho quantidade={carrinho.quantidade} onClick={carrinho.abrirCarrinho} className={styles.carrinho} />
        </div>
      </header>

      <main>
        <section className={styles.banner} aria-labelledby="titulo-v2">
          <div className={styles.bannerTexto}>
            <h1 id="titulo-v2" className={styles.bannerTitulo}>
              Presentes com a sua arte
            </h1>
            <p className={styles.bannerLead}>Canecas, copos e squeezes para o fim de ano. Você cria, a gente imprime.</p>
            <button type="button" className="btn btn-escuro" onClick={verCanecas}>
              Ver canecas
              <Icone nome="seta-direita" tamanho={18} />
            </button>
          </div>
          <div className={styles.prateleira} aria-hidden="true">
            {PRATELEIRA.map((cor) => (
              <ProdutoArte key={cor.id} tipo="caneca" cor={cor} className={styles.prateleiraArte} />
            ))}
          </div>
        </section>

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

        <div className={styles.corpo}>
          <aside className={styles.lateral} aria-labelledby="filtros-v2">
            <div className={styles.lateralTopo}>
              <h2 id="filtros-v2" className={styles.lateralTitulo}>
                Filtros
              </h2>
              {catalogo.filtrosAtivos > 0 && (
                <button type="button" className={styles.limpar} onClick={catalogo.limparFiltros}>
                  Limpar
                </button>
              )}
            </div>
            <PainelFiltros catalogo={catalogo} />
          </aside>

          <section
            ref={resultadosRef}
            id="produtos-v2"
            tabIndex={-1}
            className={styles.resultados}
            aria-labelledby="resultados-v2"
          >
            <div className={styles.barra}>
              <div className={styles.barraTexto}>
                <h2 id="resultados-v2" className={styles.resultadosTitulo}>
                  {tituloResultados}
                </h2>
                <p className={styles.contagem} aria-live="polite" aria-atomic="true">
                  {rotuloQuantidade(catalogo.total)}
                </p>
              </div>
              <div className={styles.barraAcoes}>
                <button
                  type="button"
                  className={cx('btn btn-secundario btn-compacto', styles.filtrar)}
                  onClick={abrirFiltros}
                  aria-haspopup="dialog"
                >
                  <Icone nome="filtro" tamanho={18} />
                  Filtrar
                  {catalogo.filtrosAtivos > 0 && <span className={styles.filtrarQtd}>{catalogo.filtrosAtivos}</span>}
                </button>
                <SeletorOrdem id="ordem-v2" valor={catalogo.ordem} onMudar={catalogo.definirOrdem} className={styles.ordem} />
              </div>
            </div>

            {catalogo.total === 0 ? (
              <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} className={styles.vazio} />
            ) : (
              <ul className={styles.grade}>
                {catalogo.resultado.map((produto) => (
                  <CartaoV2
                    key={produto.id}
                    produto={produto}
                    onPersonalizar={(p) => carrinho.personalizar(p)}
                    onAdicionar={(p, cor) => carrinho.adicionarAoCarrinho(p, cor)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className={styles.beneficios} aria-labelledby="beneficios-v2">
          <h2 id="beneficios-v2" className="sr-only">
            Como funciona a compra
          </h2>
          <ul className={styles.beneficiosLista}>
            {BENEFICIOS.map((beneficio) => (
              <li key={beneficio.titulo} className={styles.beneficio}>
                <Icone nome={beneficio.icone} tamanho={24} className={styles.beneficioIcone} />
                <div>
                  <p className={styles.beneficioTitulo}>{beneficio.titulo}</p>
                  <p className={styles.beneficioTexto}>{beneficio.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <RodapeLoja className={styles.rodape} />

      <dialog ref={folhaRef} className={styles.folha} aria-labelledby="folha-titulo-v2" onClick={cliqueNaFolha}>
        <div className={styles.folhaConteudo}>
          <div className={styles.folhaTopo}>
            <h2 id="folha-titulo-v2" className={styles.folhaTitulo}>
              Filtros
            </h2>
            <button type="button" className="btn-icone" onClick={fecharFiltros} aria-label="Fechar filtros">
              <Icone nome="fechar" />
            </button>
          </div>
          <div className={styles.folhaCorpo}>
            <PainelFiltros catalogo={catalogo} />
          </div>
          <div className={styles.folhaRodape}>
            <button type="button" className="btn btn-secundario btn-compacto" onClick={catalogo.limparFiltros}>
              Limpar
            </button>
            <button type="button" className="btn btn-primario btn-compacto" onClick={fecharFiltros}>
              {catalogo.total === 0 ? 'Nenhum resultado' : `Ver ${rotuloQuantidade(catalogo.total)}`}
            </button>
          </div>
        </div>
      </dialog>

      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
