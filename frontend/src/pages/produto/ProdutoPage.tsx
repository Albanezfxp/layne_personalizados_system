import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Logo } from '../../components/layout/Logo'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { CampoUnidades } from '../../components/ui/CampoUnidades'
import { Icone } from '../../components/ui/Icone'
import { Preco } from '../../components/ui/Preco'
import { nomeCompleto } from '../../features/products/catalogo'
import { areaDe } from '../../features/products/areasImpressao'
import { CafeServido } from '../../features/products/components/CafeServido'
import { FluxoFacil } from '../../features/products/components/FluxoFacil'
import { PersonalizarProduto } from '../../features/products/components/PersonalizarProduto'
import { SeletorFluxo, type Fluxo } from '../../features/products/components/SeletorFluxo'
import { TourPersonalizacao } from '../../features/products/components/TourPersonalizacao'
import { ProdutoArte } from '../../features/products/components/ProdutoArte'
import { Visualizador3D } from '../../features/products/components/Visualizador3D'
import { estiloCor } from '../../features/products/estiloCor'
import { PRODUTOS } from '../../features/products/mock/produtos'
import { designDoEditor, enviarOriginais, exportarArteHD } from '../../features/products/exportarArte'
import { enviarRascunho } from '../../features/storage/enviarRascunho'
import { criarFaixa, ladoVisivel, normalizarAngulo, type ElementoArte, type Lado } from '../../features/products/personalizacao'
import { useCarrinhoDemo, type ExtrasPersonalizacao } from '../../features/products/useCarrinhoDemo'
import { corEscura } from '../../features/products/estilosFaceis'
import { arteBase, corDoCorpo } from '../../features/products/modelosCaneca'
import { useFluxoFacil } from '../../features/products/useFluxoFacil'
import { usePersonalizacao } from '../../features/products/usePersonalizacao'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { CorProduto, Produto } from '../../types/produto'
import { formatarPreco } from '../../utils/formatarPreco'
import { cx } from '../../utils/texto'
import NaoEncontradoPage from '../NaoEncontradoPage'
import { PaginaProdutoPronto } from './ProdutoProntoPage'
import styles from './ProdutoPage.module.css'

/** Graus por segundo no giro automático. */
const VELOCIDADE_GIRO = 45
const UNIDADES_MAX = 999

/** Produtos cuja prévia abre com o café sendo servido: a caneca de porcelana e as xícaras. */
function abreComCafe(produto: Produto) {
  return produto.id === 'caneca-branca' || produto.categoria === 'xicaras'
}

function plural(n: number, singular: string, pluralizado: string) {
  return `${n} ${n === 1 ? singular : pluralizado}`
}

/** "com 2 textos e 1 imagem" para o aviso do carrinho. */
function resumoArte(impressos: ElementoArte[], comFundo: boolean): string {
  const textos = impressos.filter((el) => el.tipo === 'texto').length
  const imagens = impressos.length - textos
  const partes = [
    textos > 0 && plural(textos, 'texto', 'textos'),
    imagens > 0 && plural(imagens, 'imagem', 'imagens'),
    comFundo && 'fundo',
  ].filter(Boolean)
  return partes.length > 0 ? `com ${partes.join(' e ')}` : 'sem personalização'
}

export default function ProdutoPage() {
  const { id } = useParams()
  const produto = PRODUTOS.find((p) => p.id === id)
  if (!produto) return <NaoEncontradoPage />
  // Itens prontos (carregadores, capinhas, embalagens) têm página própria, sem editor.
  if (!produto.personalizavel) return <PaginaProdutoPronto key={produto.id} produto={produto} />
  // A key reinicia o estado (personalização, ângulo) ao navegar para outro produto.
  return <PaginaProduto key={produto.id} produto={produto} />
}

function PaginaProduto({ produto }: { produto: Produto }) {
  const [params] = useSearchParams()
  const carrinho = useCarrinhoDemo()
  const [cor, setCor] = useState(() => produto.cores.find((c) => c.id === params.get('cor')) ?? produto.cores[0])
  const [unidades, setUnidades] = useState(1)
  const [enviandoArte, setEnviandoArte] = useState(false)
  // O ref barra cliques em sequência antes do React redesenhar o botão desabilitado.
  const envioEmCurso = useRef(false)
  const [tutorialAberto, setTutorialAberto] = useState(false)
  // O passo "Editar o elemento" do tour monta um exemplo real (texto "Layne") e o desfaz ao sair do passo.
  const exemploTour = useRef<{ criado: string | null; selecaoTemporaria: boolean }>({ criado: null, selecaoTemporaria: false })

  const faixa = useMemo(() => {
    const area = areaDe(produto.arte, produto.impressao)
    return area && produto.impressao ? criarFaixa(produto.arte, area, produto.impressao) : null
  }, [produto.arte, produto.impressao])
  const personalizacao = usePersonalizacao(faixa)
  // Modo fácil (estilos prontos) por padrão: é o caminho de quem nunca personalizou nada.
  const [fluxo, setFluxo] = useState<Fluxo>(() => (params.get('modo') === 'livre' ? 'livre' : 'facil'))
  const facil = useFluxoFacil(personalizacao, faixa, {
    produtoEscuro: corEscura(corDoCorpo(produto.arte, cor.hex)),
    // A arte do modo fácil fica na frente: se a prévia estiver mostrando o verso, volta para ela.
    aoAplicar: () => {
      if (ladoVisivel(anguloRef.current) !== 'frente') irPara(0)
    },
  })

  function escolherCor(nova: CorProduto) {
    setCor(nova)
    facil.definirProdutoEscuro(corEscura(corDoCorpo(produto.arte, nova.hex)))
  }

  /* ---------- Ângulo da prévia 3D ---------- */
  const [angulo, setAngulo] = useState(0)
  const [girando, setGirando] = useState(false)
  const reduzirMovimento = useMediaQuery('(prefers-reduced-motion: reduce)')
  const anguloRef = useRef(angulo)
  const animacao = useRef<number | null>(null)

  useEffect(() => {
    anguloRef.current = angulo
  }, [angulo])

  function pararAnimacao() {
    if (animacao.current !== null) cancelAnimationFrame(animacao.current)
    animacao.current = null
  }

  useEffect(() => pararAnimacao, [])

  useEffect(() => {
    if (!girando) return
    let anterior = performance.now()
    let quadro = 0
    const passo = (agora: number) => {
      const segundos = (agora - anterior) / 1000
      anterior = agora
      setAngulo((a) => normalizarAngulo(a - VELOCIDADE_GIRO * segundos))
      quadro = requestAnimationFrame(passo)
    }
    quadro = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(quadro)
  }, [girando])

  /** Gira até `alvo` pelo caminho mais curto (instantâneo se a pessoa pediu menos movimento). */
  function irPara(alvo: number) {
    setGirando(false)
    pararAnimacao()
    const inicio = anguloRef.current
    const delta = ((((alvo - inicio + 180) % 360) + 360) % 360) - 180
    if (reduzirMovimento || Math.abs(delta) < 1) {
      setAngulo(normalizarAngulo(alvo))
      return
    }
    const comeco = performance.now()
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - comeco) / 450)
      const suave = 1 - (1 - t) ** 3
      setAngulo(normalizarAngulo(inicio + delta * suave))
      animacao.current = t < 1 ? requestAnimationFrame(passo) : null
    }
    animacao.current = requestAnimationFrame(passo)
  }

  function interagir() {
    setGirando(false)
    pararAnimacao()
  }

  function alternarGiro() {
    if (reduzirMovimento) {
      irPara(anguloRef.current - 90)
      return
    }
    pararAnimacao()
    setGirando((g) => !g)
  }

  function mostrarLado(lado: Lado) {
    if (lado === 'frente') irPara(0)
    else if (lado === 'verso') irPara(180)
  }

  const visivel = ladoVisivel(angulo)
  const ladoAtual: Lado = personalizacao.modo === 'volta' ? 'volta' : visivel
  /** 0 com a frente virada para a pessoa, 1 com o verso. */
  const progressoVerso = (1 - Math.cos((angulo * Math.PI) / 180)) / 2

  /* ---------- Compra ---------- */
  const nome = nomeCompleto(produto)
  const total = produto.precoCentavos * unidades
  const objeto = arteBase(produto.arte) === 'caneca' ? 'da caneca' : 'do produto'

  function desfazerExemploTour() {
    const exemplo = exemploTour.current
    if (exemplo.criado) personalizacao.remover(exemplo.criado)
    else if (exemplo.selecaoTemporaria) personalizacao.selecionar(null)
    exemploTour.current = { criado: null, selecaoTemporaria: false }
  }

  function aoMudarPassoTour(idPasso: string) {
    if (idPasso !== 'editor-elemento') {
      desfazerExemploTour()
      return
    }
    const exemplo = exemploTour.current
    if (personalizacao.selecionado || exemplo.criado || exemplo.selecaoTemporaria) return
    const existentes = personalizacao.elementos
    if (existentes.length > 0) {
      // Já há elementos: só escolhe o do topo para mostrar o editor.
      personalizacao.selecionar(existentes[existentes.length - 1].id)
      exemplo.selecaoTemporaria = true
      return
    }
    const novo = personalizacao.adicionarTexto(ladoAtual)
    personalizacao.atualizar(novo, { texto: 'Layne' })
    exemplo.criado = novo
  }

  function trocarFluxo(novo: Fluxo) {
    setFluxo(novo)
    if (tutorialAberto) fecharTour()
  }

  function fecharTour() {
    desfazerExemploTour()
    setTutorialAberto(false)
  }

  async function adicionar() {
    if (envioEmCurso.current) return
    envioEmCurso.current = true
    const detalhe = produto.personalizavel ? resumoArte(personalizacao.impressos, personalizacao.fundo !== null) : undefined
    let extras: ExtrasPersonalizacao | undefined = produto.personalizavel
      ? { observacoes: personalizacao.observacoes }
      : undefined

    // Com arte no editor: gera o PNG em alta, sobe para o R2 e só então entra na sacola.
    const temArte = personalizacao.impressos.length > 0 || personalizacao.fundo !== null
    if (extras && faixa && temArte) {
      setEnviandoArte(true)
      try {
        const arte = await exportarArteHD({
          faixa,
          // Lado marcado mas vazio (e sem fundo) não vira peça em branco na folha.
          lados: personalizacao.ladosImpressos.filter(
            (lado) => personalizacao.fundo !== null || personalizacao.impressos.some((el) => el.lado === lado),
          ),
          elementos: personalizacao.impressos,
          fundo: personalizacao.fundo,
        })
        const [chaveHd, chavePreview, originais] = await Promise.all([
          enviarRascunho(arte.hd),
          enviarRascunho(arte.preview),
          enviarOriginais(personalizacao.impressos, personalizacao.fundo),
        ])
        extras = {
          ...extras,
          arte: { chaveHd, chavePreview, originais, miniatura: arte.miniatura, largura: arte.largura, altura: arte.altura, enviadaEm: Date.now() },
          designJson: designDoEditor(personalizacao, produto.arte, arte.impressao),
        }
        if (arte.reduzida) carrinho.avisar('Sua arte foi gerada em resolução menor que 300 dpi neste aparelho.', undefined, 'warning')
      } catch {
        carrinho.avisar('Não foi possível enviar a arte agora. Verifique a conexão e tente de novo.', undefined, 'danger')
        setEnviandoArte(false)
        envioEmCurso.current = false
        return
      }
      setEnviandoArte(false)
    }
    carrinho.adicionarAoCarrinho(produto, cor, unidades, detalhe, extras)
    envioEmCurso.current = false
  }

  return (
    <div className={styles.pagina}>
      <title>{`${nome} personalizada · Layne Personalizados`}</title>

      <header className={styles.cabecalho}>
        <Link to="/catalogo" className={styles.marca} aria-label="Layne Personalizados, catálogo">
          <Logo className={styles.logo} />
        </Link>
        <button
          type="button"
          className={styles.sacola}
          onClick={carrinho.abrirCarrinho}
          aria-label={`Carrinho, ${plural(carrinho.quantidade, 'item', 'itens')}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M9 8V6.5a3 3 0 0 1 6 0V8" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          {carrinho.quantidade > 0 && (
            <span className={styles.contador} aria-hidden="true">
              {carrinho.quantidade > 99 ? '99+' : carrinho.quantidade}
            </span>
          )}
        </button>
      </header>

      <main className={styles.principal}>
        <Link to="/catalogo" className={styles.voltar}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Voltar
        </Link>

        <div className={styles.corpo}>
        <section className={styles.info} aria-labelledby="nome-produto">
          <div className={styles.textos}>
            <h1 id="nome-produto" className={styles.nome}>
              {nome}
            </h1>
            <p className={styles.descricao}>{produto.descricao}</p>
          </div>
        </section>

        <section className={cx(styles.palco, faixa && styles.palcoFixo)} aria-label="Prévia do produto">
          {faixa ? (
            <>
              <div className={styles.previa} data-tour="previa-3d">
              <Visualizador3D
                tipo={produto.arte}
                cor={cor}
                faixa={faixa}
                elementos={personalizacao.impressos}
                ladosImpressos={personalizacao.ladosImpressos}
                fundo={personalizacao.fundo}
                angulo={angulo}
                onAngulo={setAngulo}
                onInteragir={interagir}
                edicao={
                  fluxo === 'livre'
                    ? {
                        selecionadoId: personalizacao.selecionado?.id ?? null,
                        onSelecionar: (idElemento) => {
                          interagir()
                          personalizacao.selecionar(idElemento)
                        },
                        onTransformar: personalizacao.atualizar,
                      }
                    : undefined
                }
                // Toca uma vez ao abrir; a key da página reinicia a animação ao trocar de produto
                sobreposicao={abreComCafe(produto) ? <CafeServido tipo={produto.arte} /> : undefined}
              />
              </div>
              {faixa.plana ? (
                <p className={styles.dicaGiro}>
                  <span>
                    {fluxo === 'livre' && personalizacao.impressos.length > 0
                      ? 'Arraste a arte para mover e o canto para redimensionar.'
                      : 'Prévia aproximada da peça.'}
                  </span>
                </p>
              ) : (
              <>
              <p className={styles.dicaGiro}>
                <svg width="44" height="16" viewBox="0 0 44 16" fill="none" aria-hidden="true">
                  <path d="M4 8c0-3 8-5 18-5s18 2 18 5-8 5-18 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M26 10l-4 3 4 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>
                  {fluxo === 'livre' && personalizacao.impressos.length > 0
                    ? 'Arraste a arte para mover e o canto para redimensionar. Fora dela, gira.'
                    : `Arraste para girar · prévia aproximada, a arte acompanha a curva ${objeto}`}
                </span>
              </p>
              <div className={styles.abas} role="group" aria-label="Lado da prévia" data-tour="abas-lado">
                <button type="button" className={styles.aba} aria-pressed={!girando && visivel === 'frente'} onClick={() => irPara(0)}>
                  Frente
                </button>
                <button type="button" className={styles.aba} aria-pressed={!girando && visivel === 'verso'} onClick={() => irPara(180)}>
                  Verso
                </button>
                <button type="button" className={styles.aba} aria-pressed={girando} onClick={alternarGiro}>
                  360°
                </button>
              </div>
              </>
              )}
            </>
          ) : (
            <ProdutoArte tipo={produto.arte} cor={cor} className={styles.arteSimples} />
          )}
        </section>

        <aside className={styles.opcoes} aria-label="Opções do produto">
          {produto.capacidade && (
            <div className={styles.opcao}>
              <p className={styles.rotulo}>Capacidade</p>
              <div className={styles.capacidades}>
                <span className={styles.capacidade} aria-current="true">
                  {produto.capacidade}
                </span>
              </div>
            </div>
          )}

          <div className={styles.preco}>
            <span className={styles.precoRotulo}>Preço un.</span>
            <span className={styles.precoValor}>
              <Preco centavos={produto.precoCentavos} />
            </span>
          </div>

          <div data-tour="cores-produto">
          <fieldset className={styles.opcao}>
            <legend className={styles.rotulo}>Cor · {cor.nome}</legend>
            <div className={styles.cores}>
              {produto.cores.map((c) => (
                <label key={c.id} className={styles.cor} title={c.nome}>
                  <input
                    type="radio"
                    name="cor-produto"
                    className={styles.corInput}
                    checked={c.id === cor.id}
                    onChange={() => escolherCor(c)}
                  />
                  <span
                    className={cx(styles.corPonto, c.translucida && styles.corTranslucida)}
                    style={estiloCor(c)}
                    aria-hidden="true"
                  />
                  <span className="sr-only">{c.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>
          </div>

          {faixa && fluxo === 'facil' ? (
            <FluxoFacil
              fluxo={facil}
              personalizacao={personalizacao}
              seletor={<SeletorFluxo valor={fluxo} onChange={trocarFluxo} />}
              cores={produto.cores}
              cor={cor}
              onCor={escolherCor}
              onAbrirLivre={() => trocarFluxo('livre')}
            />
          ) : faixa ? (
            <PersonalizarProduto
              personalizacao={personalizacao}
              faixa={faixa}
              ladoVisivel={ladoAtual}
              corProduto={cor}
              onMostrarLado={mostrarLado}
              onAbrirTutorial={() => setTutorialAberto(true)}
              seletor={<SeletorFluxo valor={fluxo} onChange={trocarFluxo} />}
            />
          ) : (
            <p className={styles.semPersonalizacao}>Este item é vendido sem personalização.</p>
          )}
        </aside>
        </div>
      </main>

      <div className={styles.barra}>
        {/* Mantém a navegação centralizada no desktop (mesma largura da coluna de compra) */}
        <div className={styles.barraEsquerda} aria-hidden="true" />

        {faixa && !faixa.plana && (
          <div className={styles.navegacao}>
            <button type="button" className={styles.seta} onClick={() => irPara(0)} aria-label="Mostrar a frente">
              <svg width="22" height="14" viewBox="0 0 22 14" fill="none" aria-hidden="true">
                <path d="M21 7H2m5-5L2 7l5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className={styles.indicador} aria-hidden="true">
              <span className={cx(styles.lado, visivel === 'frente' && styles.ladoAtivo)}>Frente</span>
              <span className={styles.trilho}>
                <span className={styles.trilhoCheio} style={{ transform: `translateX(${progressoVerso * 30}px)` }} />
              </span>
              <span className={cx(styles.lado, visivel === 'verso' && styles.ladoAtivo)}>Verso</span>
            </div>
            <button type="button" className={styles.seta} onClick={() => irPara(180)} aria-label="Mostrar o verso">
              <svg width="22" height="14" viewBox="0 0 22 14" fill="none" aria-hidden="true">
                <path d="M1 7h19m-5-5l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        )}

        <div className={styles.compra} data-tour="compra">
          <div className={styles.quantidade} role="group" aria-label="Quantidade">
            <button
              type="button"
              onClick={() => setUnidades((u) => Math.max(1, u - 1))}
              disabled={unidades <= 1}
              aria-label="Diminuir quantidade"
            >
              <Icone nome="menos" tamanho={18} />
            </button>
            <CampoUnidades valor={unidades} max={UNIDADES_MAX} onChange={setUnidades} />
            <button
              type="button"
              onClick={() => setUnidades((u) => Math.min(UNIDADES_MAX, u + 1))}
              aria-label="Aumentar quantidade"
            >
              <Icone nome="mais" tamanho={18} />
            </button>
          </div>
          <button type="button" className={styles.adicionar} onClick={() => void adicionar()} disabled={personalizacao.carregando || enviandoArte}>
            {enviandoArte ? 'Enviando arte…' : `Adicionar · ${formatarPreco(total)}`}
          </button>
        </div>
      </div>

      <TourPersonalizacao aberto={tutorialAberto} onFechar={fecharTour} aoMudarPasso={aoMudarPassoTour} />
      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
