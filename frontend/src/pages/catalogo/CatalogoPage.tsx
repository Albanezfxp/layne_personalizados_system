import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CabecalhoLoja } from '../../components/layout/CabecalhoLoja'
import { RodapeLoja } from '../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { Button } from '../../components/ui/Button'
import { UnfoldAccordion, type UnfoldAccordionItem } from '../../components/ui/UnfoldAccordion'
import { Icone } from '../../components/ui/Icone'
import { FAIXAS_PRECO, categoriaDe, rotuloQuantidade } from '../../features/products/catalogo'
import { CartaoProduto } from '../../features/products/components/CartaoProduto'
import { MenuFiltros } from '../../features/products/components/MenuFiltros'
import { SecaoAcessorios } from '../../features/products/components/SecaoAcessorios'
import { SemResultados } from '../../features/products/components/SemResultados'
import { jsonLdCatalogo } from '../../features/products/dadosEstruturados'
import { filtrosNaUrl, lerFiltrosDaUrl } from '../../features/products/filtrosUrl'
import { useCatalogoVivo } from '../../features/products/catalogoVivo'
import { useCarrinhoDemo } from '../../features/products/useCarrinhoDemo'
import { useCatalogo, type Catalogo } from '../../features/products/useCatalogo'
import { rolarAte } from '../../utils/rolagem'
import styles from './CatalogoPage.module.css'
import { HeroPingo } from './HeroPingo'

/** Produtos por vez na grade; "Ver mais" soma outro tanto. */
const LOTE = 12

// Guardado fora do componente: ao voltar de um produto, a grade continua do mesmo tamanho.
let ultimoLimite = { filtros: '', limite: LOTE }

const DUVIDAS: UnfoldAccordionItem[] = [
  {
    id: 'personalizacao',
    subtitle: 'Personalização',
    title: 'Como funciona a personalização?',
    content: (
      <p>
        Escolha o produto e a cor e toque em Personalizar. No editor você coloca texto, escolhe fonte e cor, envia
        imagem ou logo e ajusta posição e tamanho dentro da área de impressão. Também há o modo simples: texto, envio
        da arte e observações.
      </p>
    ),
  },
  {
    id: 'arquivos',
    subtitle: 'Arte',
    title: 'Que imagem posso enviar?',
    content: (
      <p>
        Envie logo, foto ou arte pelo próprio editor. Prefira imagens grandes e nítidas: o site avisa quando a imagem
        é pequena demais, para a impressão não sair borrada. Em canecas a arte dá a volta no produto, e o preview
        mostra a imagem de forma aproximada.
      </p>
    ),
  },
  {
    id: 'pagamento',
    subtitle: 'Pedido',
    title: 'Como pago e acompanho o pedido?',
    content: (
      <p>
        O pedido é feito somente pelo site, com pagamento por Pix ou cartão. Depois de pago, ele entra na fila de
        produção e você recebe o número do pedido. Acompanhe pelo link ou por e-mail: o status passa por recebido, em
        produção, pronto e entregue, e você é avisado a cada mudança.
      </p>
    ),
  },
  {
    id: 'entrega',
    subtitle: 'Entrega',
    title: 'Envio ou retirada?',
    content: (
      <p>
        A forma de entrega, envio ou retirada, é escolhida no carrinho, junto com os seus dados. Para tirar dúvidas,
        use o botão de WhatsApp do site.
      </p>
    ),
  },
]

interface FiltroAtivo {
  id: string
  rotulo: string
  remover: () => void
}

/** Filtros aplicados viram pílulas removíveis acima da grade (a categoria já aparece nos chips). */
function filtrosAtivos(catalogo: Catalogo): FiltroAtivo[] {
  const lista: FiltroAtivo[] = []
  const busca = catalogo.busca.trim()
  if (busca) lista.push({ id: 'busca', rotulo: `“${busca}”`, remover: () => catalogo.definirBusca('') })
  const { min, max } = catalogo.faixaPreco
  if (min !== null || max !== null) {
    const faixa = FAIXAS_PRECO.find((f) => f.min === min && f.max === max)
    lista.push({
      id: 'preco',
      rotulo: faixa?.rotulo ?? 'Faixa de preço',
      remover: () => catalogo.definirFaixaPreco({ min: null, max: null }),
    })
  }
  return lista
}

export default function CatalogoPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [filtrosIniciais] = useState(() => lerFiltrosDaUrl(params))
  const { produtos, categorias } = useCatalogoVivo()
  const catalogo = useCatalogo(produtos, { iniciais: filtrosIniciais })
  const carrinho = useCarrinhoDemo()
  const resultadosRef = useRef<HTMLElement>(null)
  const jsonLd = useMemo(() => jsonLdCatalogo(produtos), [produtos])

  const { busca, categoria } = catalogo
  useEffect(() => {
    const proximo = filtrosNaUrl(params, { busca, categoria })
    if (proximo.toString() !== params.toString()) setParams(proximo, { replace: true, preventScrollReset: true })
  }, [busca, categoria, params, setParams])

  const ativos = filtrosAtivos(catalogo)

  // Mudar busca, categoria, preço ou ordem recomeça do primeiro lote.
  const filtros = JSON.stringify([busca, categoria, catalogo.faixaPreco, catalogo.ordem])
  const [corte, setCorte] = useState(() => ultimoLimite)
  const limite = corte.filtros === filtros ? corte.limite : LOTE
  const visiveis = catalogo.resultado.slice(0, limite)
  // Só uma fileira a mais, cortada, para mostrar que a lista continua.
  const espiada = catalogo.resultado.slice(limite, limite + 4)
  const gradeRef = useRef<HTMLUListElement>(null)

  function verMais() {
    ultimoLimite = { filtros, limite: limite + LOTE }
    flushSync(() => setCorte(ultimoLimite))
    // O foco vai para o primeiro produto novo (o botão pode ter sumido).
    gradeRef.current?.children[limite]?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true })
  }

  function cartao(produto: (typeof visiveis)[number]) {
    return (
      <CartaoProduto
        key={produto.id}
        produto={produto}
        onPersonalizar={(p, cor) => navigate(`/produto/${p.id}?cor=${cor.id}`)}
        onAdicionar={(p, cor) => carrinho.adicionarAoCarrinho(p, cor)}
      />
    )
  }
  const tituloResultados = catalogo.categoria ? categoriaDe(catalogo.categoria).nome : 'Todos os produtos'

  function irParaProdutos() {
    rolarAte(resultadosRef.current)
    resultadosRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className={styles.pagina}>
      <title>Canecas, copos e xícaras personalizados · Layne Personalizados</title>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <a href="#produtos" className="pular-conteudo">
        Pular para os produtos
      </a>

      <CabecalhoLoja quantidadeCarrinho={carrinho.quantidade} onAbrirCarrinho={carrinho.abrirCarrinho} />

      <main className={styles.principal}>
        <HeroPingo onPersonalizar={irParaProdutos} />

        <section
          ref={resultadosRef}
          id="produtos"
          tabIndex={-1}
          className={styles.resultados}
          aria-labelledby="titulo-resultados"
        >
          <div className={styles.barra}>
            <div>
              <h2 id="titulo-resultados" className={styles.resultadosTitulo}>
                {tituloResultados}
              </h2>
              <p className={styles.contagem} aria-live="polite" aria-atomic="true">
                {rotuloQuantidade(catalogo.total)}
              </p>
            </div>
            <MenuFiltros catalogo={catalogo} />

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
            {categorias.map((c) => (
              <button
                key={c.id}
                type="button"
                className="chip"
                aria-pressed={catalogo.categoria === c.id}
                onClick={() => catalogo.definirCategoria(c.id)}
              >
                {c.nome}
              </button>
            ))}
          </div>

          {ativos.length > 0 && (
            <ul className={styles.ativos} aria-label="Filtros aplicados">
              {ativos.map((filtro) => (
                <li key={filtro.id}>
                  <button
                    type="button"
                    className={styles.ativo}
                    onClick={filtro.remover}
                    aria-label={`Remover filtro ${filtro.rotulo}`}
                  >
                    {filtro.rotulo}
                    <Icone nome="fechar" tamanho={14} />
                  </button>
                </li>
              ))}
              {ativos.length > 1 && (
                <li>
                  <button type="button" className={styles.limparTudo} onClick={catalogo.limparFiltros}>
                    Limpar tudo
                  </button>
                </li>
              )}
            </ul>
          )}

          {catalogo.total === 0 ? (
            <SemResultados
              busca={catalogo.busca}
              onLimpar={catalogo.limparFiltros}
              onBuscarEmTodos={catalogo.categoria ? () => catalogo.definirCategoria(null) : undefined}
              className={styles.vazio}
            />
          ) : (
            <>
              <ul ref={gradeRef} className={styles.grade}>
                {visiveis.map(cartao)}
              </ul>
              {espiada.length > 0 && (
                <div className={styles.mais}>
                  <ul className={`${styles.grade} ${styles.espiada}`} aria-hidden="true" inert>
                    {espiada.map(cartao)}
                  </ul>
                  <Button variante="contorno" className={styles.verMais} onClick={verMais}>
                    Ver mais
                  </Button>
                </div>
              )}
            </>
          )}
        </section>

        <SecaoAcessorios
          produtos={produtos}
          onVerCategoria={(categoria) => {
            catalogo.limparFiltros()
            catalogo.definirCategoria(categoria)
            rolarAte(resultadosRef.current)
    resultadosRef.current?.focus({ preventScroll: true })
          }}
        />

        <section className={styles.comoFunciona} aria-labelledby="como-funciona">
          <h2 id="como-funciona" className={styles.comoTitulo}>
            Como funciona
          </h2>
          <ol className={styles.passos}>
            <li className={styles.passo}>
              <span className={styles.passoNumero} aria-hidden="true">
                1
              </span>
              <p>
                <strong>Escolha o produto</strong>, a cor e toque em Personalizar.
              </p>
            </li>
            <li className={styles.passo}>
              <span className={styles.passoNumero} aria-hidden="true">
                2
              </span>
              <p>
                <strong>Crie a sua arte</strong> no editor: texto, fonte, cor, imagem e posição.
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
        </section>

        <section className={styles.duvidas} aria-labelledby="duvidas-catalogo">
          <h2 id="duvidas-catalogo" className={styles.comoTitulo}>
            Dúvidas sobre personalizados
          </h2>
          <UnfoldAccordion items={DUVIDAS} defaultOpen={['personalizacao']} className={styles.duvidasLista} />
        </section>
      </main>

      <RodapeLoja />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
