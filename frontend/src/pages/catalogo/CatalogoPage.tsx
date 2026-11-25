import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CabecalhoLoja } from '../../components/layout/CabecalhoLoja'
import { RodapeLoja } from '../../components/layout/RodapeLoja'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { UnfoldAccordion, type UnfoldAccordionItem } from '../../components/ui/UnfoldAccordion'
import { Icone, type NomeIcone } from '../../components/ui/Icone'
import { CORES_DISPONIVEIS, FAIXAS_PRECO, categoriaDe, rotuloQuantidade } from '../../features/products/catalogo'
import { CarrosselVitrine } from '../../features/products/components/CarrosselVitrine'
import { CartaoProduto } from '../../features/products/components/CartaoProduto'
import { FolhaFiltros } from '../../features/products/components/FolhaFiltros'
import { SecaoAcessorios } from '../../features/products/components/SecaoAcessorios'
import { SemResultados } from '../../features/products/components/SemResultados'
import { SeletorOrdem } from '../../features/products/components/SeletorOrdem'
import { jsonLdCatalogo } from '../../features/products/dadosEstruturados'
import { filtrosNaUrl, lerFiltrosDaUrl } from '../../features/products/filtrosUrl'
import { FOTOS_VITRINE } from '../../features/products/fotosVitrine'
import { CATEGORIAS, PRODUTOS } from '../../features/products/mock/produtos'
import { useCarrinhoDemo } from '../../features/products/useCarrinhoDemo'
import { useCatalogo, type Catalogo } from '../../features/products/useCatalogo'
import { rolarAte } from '../../utils/rolagem'
import styles from './CatalogoPage.module.css'
import { Button } from '@/components/ui/Button'

const GARANTIAS: Array<{ icone: NomeIcone; texto: string }> = [
  { icone: 'cartao', texto: 'Pix ou cartão' },
  { icone: 'caminhao', texto: 'Envio ou retirada' },
]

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
    id: 'aprovacao',
    subtitle: 'Arte',
    title: 'Posso aprovar a arte antes da produção?',
    content: (
      <p>
        Sim, a escolha é sua. Ao personalizar, você indica se quer aprovar a arte antes da produção ou se prefere a
        produção direta.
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
  for (const id of catalogo.cores) {
    const cor = CORES_DISPONIVEIS.find((c) => c.id === id)
    if (cor) lista.push({ id: `cor-${id}`, rotulo: cor.nome, remover: () => catalogo.alternarCor(id) })
  }
  const { min, max } = catalogo.faixaPreco
  if (min !== null || max !== null) {
    const faixa = FAIXAS_PRECO.find((f) => f.min === min && f.max === max)
    lista.push({
      id: 'preco',
      rotulo: faixa?.rotulo ?? 'Faixa de preço',
      remover: () => catalogo.definirFaixaPreco({ min: null, max: null }),
    })
  }
  if (catalogo.apenasPersonalizaveis) {
    lista.push({ id: 'tipo', rotulo: 'Personalizáveis', remover: () => catalogo.definirApenasPersonalizaveis(false) })
  }
  return lista
}

export default function CatalogoPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [filtrosIniciais] = useState(() => lerFiltrosDaUrl(params))
  const catalogo = useCatalogo(PRODUTOS, { iniciais: filtrosIniciais })
  const carrinho = useCarrinhoDemo()
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const resultadosRef = useRef<HTMLElement>(null)
  const jsonLd = useMemo(() => jsonLdCatalogo(PRODUTOS), [])

  const { busca, categoria, cores } = catalogo
  useEffect(() => {
    const proximo = filtrosNaUrl(params, { busca, categoria, cores })
    if (proximo.toString() !== params.toString()) setParams(proximo, { replace: true, preventScrollReset: true })
  }, [busca, categoria, cores, params, setParams])

  const ativos = filtrosAtivos(catalogo)
  const qtdFiltros = catalogo.cores.length + ativos.filter((f) => f.id === 'preco' || f.id === 'tipo').length
  const tituloResultados = catalogo.categoria ? categoriaDe(catalogo.categoria).nome : 'Todos os produtos'

  function buscar() {
    rolarAte(resultadosRef.current)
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
        <section className={styles.hero} aria-labelledby="titulo-catalogo">
          <div className={styles.heroPainel}>
            <div className={styles.heroTexto}>
              <h1 id="titulo-catalogo" className={styles.heroTitulo}>
                Do seu jeito.
              </h1>
              <p className={styles.heroLead}>
                Canecas, copos, xícaras e squeezes com o seu nome, a sua foto ou a sua logo. Escolha, personalize e
                pague aqui mesmo, pelo celular.
              </p>
              <form role="search" className={styles.busca} onSubmit={(e) => { e.preventDefault(); buscar() }}>
                <label htmlFor="busca-catalogo" className="sr-only">Buscar produtos</label>
                <div className={styles.buscaCampo}>
                  <Icone nome="busca" tamanho={20} className={styles.buscaIcone} />
                  <input id="busca-catalogo" type="search" className={styles.buscaInput} value={catalogo.busca} onChange={(e) => catalogo.definirBusca(e.target.value)} placeholder="Caneca, copo, xícara…" autoComplete="off" />
                </div>
                <Button type="submit" tamanho="compacto">Buscar</Button>
              </form>
              <ul className={styles.garantias}>
                {GARANTIAS.map((g) => (
                  <li key={g.texto} className={styles.garantia}>
                    <Icone nome={g.icone} tamanho={18} className={styles.garantiaIcone} />
                    {g.texto}
                  </li>
                ))}
              </ul>
            </div>
            <CarrosselVitrine fotos={FOTOS_VITRINE} className={styles.heroCarrossel} />
          </div>
        </section>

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
            <div className={styles.barraAcoes}>
              <Button
                variante="contorno" tamanho="compacto"
                onClick={() => setFiltrosAbertos(true)}
                aria-haspopup="dialog"
              >
                <Icone nome="filtro" tamanho={18} />
                Filtrar
                {qtdFiltros > 0 && (
                  <span className={styles.filtrarQtd}>
                    {qtdFiltros}
                    <span className="sr-only"> ativos</span>
                  </span>
                )}
              </Button>
              <SeletorOrdem id="ordem-catalogo" valor={catalogo.ordem} onMudar={catalogo.definirOrdem} className={styles.ordem} />
            </div>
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
            {CATEGORIAS.map((c) => (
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
            <SemResultados busca={catalogo.busca} onLimpar={catalogo.limparFiltros} className={styles.vazio} />
          ) : (
            <ul className={styles.grade}>
              {catalogo.resultado.map((produto) => (
                <CartaoProduto
                  key={produto.id}
                  produto={produto}
                  coresFiltro={catalogo.cores}
                  onPersonalizar={(p, cor) => navigate(`/produto/${p.id}?cor=${cor.id}`)}
                  onAdicionar={(p, cor) => carrinho.adicionarAoCarrinho(p, cor)}
                />
              ))}
            </ul>
          )}
        </section>

        <SecaoAcessorios
          produtos={PRODUTOS}
          onVerCategoria={(categoria) => {
            catalogo.limparFiltros()
            catalogo.definirCategoria(categoria)
            rolarAte(resultadosRef.current)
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
      <FolhaFiltros catalogo={catalogo} aberta={filtrosAbertos} onFechar={() => setFiltrosAbertos(false)} />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
