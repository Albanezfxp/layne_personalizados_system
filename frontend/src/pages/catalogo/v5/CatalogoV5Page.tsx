import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BotaoCarrinho } from '../../../components/layout/BotaoCarrinho'
import { Logo } from '../../../components/layout/Logo'
import { RodapeLoja } from '../../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../../components/ui/AvisoFlutuante'
import { Icone } from '../../../components/ui/Icone'
import { ROTULO_DESTAQUE, nomeCompleto, rotuloQuantidade } from '../../../features/products/catalogo'
import { ProdutoArte } from '../../../features/products/components/ProdutoArte'
import { SemResultados } from '../../../features/products/components/SemResultados'
import { Swatches } from '../../../features/products/components/Swatches'
import { estiloCor } from '../../../features/products/estiloCor'
import { CATEGORIAS, CORES, PRODUTOS } from '../../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../../features/products/useCarrinhoDemo'
import { useCatalogo } from '../../../features/products/useCatalogo'
import type { CorProduto, Produto } from '../../../types/produto'
import { formatarPreco } from '../../../utils/formatarPreco'
import { cx } from '../../../utils/texto'
import { SeletorPropostas } from '../SeletorPropostas'
import styles from './CatalogoV5.module.css'

const LIMITE_TEXTO = 20

/* Tintas da prévia: o rosa e os pingos da logo, mais o grafite. Amarelo fica de fora (some no branco). */
const TINTAS: CorProduto[] = [
  CORES.rosa,
  CORES.azul,
  CORES.verde,
  CORES.roxo,
  { id: 'grafite', nome: 'Grafite', hex: '#3D3D3D' },
]

interface CartaoProps {
  produto: Produto
  texto: string
  tinta: CorProduto
  onPersonalizar: (produto: Produto, texto: string) => void
  onAdicionar: (produto: Produto, cor: CorProduto) => void
}

function CartaoV5({ produto, texto, tinta, onPersonalizar, onAdicionar }: CartaoProps) {
  const [cor, setCor] = useState(produto.cores[0])
  const idNome = `v5-nome-${produto.id}`
  const nome = nomeCompleto(produto)
  const textoPrevia = texto.trim()

  return (
    <li className={styles.item}>
      <article className={styles.card} aria-labelledby={idNome}>
        <div className={styles.midia}>
          {produto.destaque && (
            <span className={styles.selo} data-tipo={produto.destaque}>
              {ROTULO_DESTAQUE[produto.destaque]}
            </span>
          )}
          <ProdutoArte
            tipo={produto.arte}
            cor={cor}
            className={styles.arte}
            texto={produto.personalizavel ? textoPrevia || 'Seu nome' : ''}
            textoFantasma={!textoPrevia}
            tinta={tinta.hex}
            mostrarArea={produto.personalizavel}
          />
        </div>
        <div className={styles.info}>
          <h3 id={idNome} className={styles.nome}>
            {produto.nome} {produto.capacidade && <span className={styles.capacidade}>{produto.capacidade}</span>}
          </h3>
          <p className={styles.detalhe}>
            {produto.areaImpressao ? (
              <>
                <Icone nome="area" tamanho={16} className={styles.detalheIcone} />
                Impressão de {produto.areaImpressao}
              </>
            ) : (
              'Sem personalização'
            )}
          </p>
          <p className={styles.preco}>{formatarPreco(produto.precoCentavos)}</p>
          <Swatches
            cores={produto.cores}
            rotulo={`Cor de ${nome}`}
            selecionada={cor.id}
            onSelecionar={produto.cores.length > 1 ? setCor : undefined}
            className={styles.swatches}
          />
          <div className={styles.acoes}>
            {produto.personalizavel ? (
              <>
                <button
                  type="button"
                  className={cx('btn btn-primario btn-bloco', styles.personalizar)}
                  onClick={() => onPersonalizar(produto, textoPrevia)}
                >
                  <Icone nome="lapis" tamanho={18} className={styles.personalizarIcone} />
                  Personalizar<span className="sr-only"> {nome}</span>
                </button>
                <button type="button" className={styles.adicionar} onClick={() => onAdicionar(produto, cor)}>
                  Adicionar ao carrinho<span className="sr-only">: {nome}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className={cx('btn btn-secundario btn-bloco', styles.personalizar)}
                onClick={() => onAdicionar(produto, cor)}
              >
                <Icone nome="sacola" tamanho={18} />
                Adicionar<span className="sr-only"> {nome} ao carrinho</span>
              </button>
            )}
          </div>
        </div>
      </article>
    </li>
  )
}

export default function CatalogoV5Page() {
  const catalogo = useCatalogo(PRODUTOS)
  const carrinho = useCarrinhoDemo()
  const [texto, setTexto] = useState('')
  const [tintaId, setTintaId] = useState(TINTAS[0].id)
  const tinta = TINTAS.find((t) => t.id === tintaId) ?? TINTAS[0]

  return (
    <div className={styles.pagina}>
      <title>Catálogo · Proposta 5, Ateliê · Layne Personalizados</title>
      <a href="#produtos-v5" className="pular-conteudo">
        Pular para os produtos
      </a>
      <SeletorPropostas atual="v5" />

      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoInterno}>
          <Link to="/catalogo/v5" className={styles.marca} aria-label="Layne Personalizados, catálogo">
            <Logo className={styles.logo} />
          </Link>
          <BotaoCarrinho quantidade={carrinho.quantidade} onClick={carrinho.abrirCarrinho} />
        </div>
      </header>

      <main className={styles.principal}>
        <div className={styles.layout}>
          <section className={styles.atelie} aria-labelledby="titulo-v5">
            <h1 id="titulo-v5" className={styles.titulo}>
              Sua arte, do seu jeito
            </h1>
            <p className={styles.lead}>
              Escreva um nome ou uma frase e veja como fica em cada produto. No editor você ainda escolhe a fonte,
              envia uma imagem e ajusta a posição.
            </p>

            <div className={styles.campo}>
              <div className={styles.campoTopo}>
                <label htmlFor="texto-v5" className={styles.rotulo}>
                  Texto da prévia
                </label>
                <span id="texto-v5-limite" className={styles.contador}>
                  {texto.length}/{LIMITE_TEXTO}
                  <span className="sr-only"> caracteres</span>
                </span>
              </div>
              <input
                id="texto-v5"
                className={styles.entrada}
                value={texto}
                maxLength={LIMITE_TEXTO}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Ex.: Ana, Equipe 2026"
                autoComplete="off"
                enterKeyHint="done"
                aria-describedby="texto-v5-limite"
              />
            </div>

            <fieldset className={styles.tintas}>
              <legend className={styles.rotulo}>Cor da tinta</legend>
              <div className={styles.gotas}>
                {TINTAS.map((opcao) => (
                  <label key={opcao.id} className={styles.tinta} title={opcao.nome}>
                    <input
                      type="radio"
                      name="tinta-v5"
                      className={styles.tintaInput}
                      checked={tinta.id === opcao.id}
                      onChange={() => setTintaId(opcao.id)}
                    />
                    <span className={styles.gota} style={estiloCor(opcao)} aria-hidden="true" />
                    <span className="sr-only">{opcao.nome}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <p className={styles.nota}>
              <Icone nome="area" tamanho={18} className={styles.notaIcone} />
              Prévia aproximada: na caneca a arte dá a volta; aqui ela aparece plana.
            </p>
          </section>

          <section id="produtos-v5" tabIndex={-1} className={styles.vitrine} aria-labelledby="produtos-titulo-v5">
            <div className={styles.ferramentas}>
              <div className={styles.ferramentasTopo}>
                <h2 id="produtos-titulo-v5" className={styles.vitrineTitulo}>
                  Escolha o produto
                </h2>
                <p className={styles.contagem} aria-live="polite" aria-atomic="true">
                  {rotuloQuantidade(catalogo.total)}
                </p>
              </div>
              <form role="search" className={styles.busca} onSubmit={(e) => e.preventDefault()}>
                <label htmlFor="busca-v5" className="sr-only">
                  Buscar produtos
                </label>
                <Icone nome="busca" className={styles.buscaIcone} />
                <input
                  id="busca-v5"
                  type="search"
                  value={catalogo.busca}
                  onChange={(e) => catalogo.definirBusca(e.target.value)}
                  placeholder="Buscar produto"
                  autoComplete="off"
                  enterKeyHint="search"
                />
              </form>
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
            </div>

            {catalogo.total === 0 ? (
              <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} className={styles.vazio} />
            ) : (
              <ul className={styles.grade}>
                {catalogo.resultado.map((produto) => (
                  <CartaoV5
                    key={produto.id}
                    produto={produto}
                    texto={texto}
                    tinta={tinta}
                    onPersonalizar={(p, t) => carrinho.personalizar(p, t)}
                    onAdicionar={(p, cor) => carrinho.adicionarAoCarrinho(p, cor)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className={styles.comoFunciona} aria-labelledby="como-v5">
          <h2 id="como-v5" className={styles.comoTitulo}>
            Como funciona
          </h2>
          <ol className={styles.passos}>
            <li className={styles.passo}>
              <span className={styles.passoNumero} aria-hidden="true">
                1
              </span>
              <p>
                <strong>Escolha o produto</strong> e toque em Personalizar.
              </p>
            </li>
            <li className={styles.passo}>
              <span className={styles.passoNumero} aria-hidden="true">
                2
              </span>
              <p>
                <strong>Crie a sua arte</strong> no editor: texto, fonte, cor e imagem.
              </p>
            </li>
            <li className={styles.passo}>
              <span className={styles.passoNumero} aria-hidden="true">
                3
              </span>
              <p>
                <strong>Pague com Pix ou cartão</strong> e acompanhe o pedido pelo link ou e-mail.
              </p>
            </li>
          </ol>
          <p className={styles.aprovacao}>
            <Icone nome="aprovar" tamanho={20} />
            Quer aprovar a arte antes de imprimirmos? Você escolhe no pedido.
          </p>
        </section>
      </main>

      <RodapeLoja />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
