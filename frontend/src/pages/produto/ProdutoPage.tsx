import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Logo } from '../../components/layout/Logo'
import { AvisoFlutuante } from '../../components/ui/AvisoFlutuante'
import { Preco } from '../../components/ui/Preco'
import { nomeCompleto } from '../../features/products/catalogo'
import { Compra } from '../../features/products/components/Compra'
import { FluxoFacil } from '../../features/products/components/FluxoFacil'
import { ProdutoArte } from '../../features/products/components/ProdutoArte'
import { Visualizador3D } from '../../features/products/components/Visualizador3D'
import { estiloCor } from '../../features/products/estiloCor'
import { corInicial, estoqueDe, recarregarCatalogo, useCatalogoVivo } from '../../features/products/catalogoVivo'
import { designDoEditor, enviarOriginais, exportarArteHD } from '../../features/products/exportarArte'
import { fotografarPeca } from '../../features/products/fotografarPeca'
import { enviarRascunho } from '../../features/storage/enviarRascunho'
import { ladoVisivel, normalizarAngulo, type ElementoArte, type Lado, type ModoImpressao } from '../../features/products/personalizacao'
import { useCarrinhoDemo, type ExtrasPersonalizacao } from '../../features/products/useCarrinhoDemo'
import { corEscura } from '../../features/products/estilosFaceis'
import { arteBase, corDoCorpo } from '../../features/products/modelosCaneca'
import { useFluxoFacil } from '../../features/products/useFluxoFacil'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { CorProduto, Produto } from '../../types/produto'
import { cx } from '../../utils/texto'
import NaoEncontradoPage from '../NaoEncontradoPage'
import { PaginaProdutoPronto } from './ProdutoProntoPage'
import estadoStyles from '../NaoEncontradoPage.module.css'
import styles from './ProdutoPage.module.css'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { Button } from '@/components/ui/Button'

/** Graus por segundo no giro automático. */
const VELOCIDADE_GIRO = 45

/* Prévia sem arte. Constantes: o Visualizador3D só redesenha a faixa quando as referências mudam. */
const SEM_ELEMENTOS: ElementoArte[] = []
const SEM_LADOS: Lado[] = []

function plural(n: number, singular: string, pluralizado: string) {
  return `${n} ${n === 1 ? singular : pluralizado}`
}

/** "360°, com 2 textos e 1 imagem" para o aviso do carrinho. */
function resumoArte(impressos: ElementoArte[], modo: ModoImpressao): string {
  const textos = impressos.filter((el) => el.tipo === 'texto').length
  const imagens = impressos.length - textos
  const partes = [textos > 0 && plural(textos, 'texto', 'textos'), imagens > 0 && plural(imagens, 'imagem', 'imagens')].filter(Boolean)
  if (partes.length === 0) return 'sem personalização'
  const onde = modo === 'volta' ? '360°, ' : modo === 'frente-verso' ? 'frente e verso, ' : ''
  return `${onde}com ${partes.join(' e ')}`
}

export default function ProdutoPage() {
  const { id } = useParams()
  const { produtos, resposta } = useCatalogoVivo()
  const produto = produtos.find((p) => p.id === id)
  if (!produto) {
    // O produto pode existir só no banco: "não encontrada" apenas depois da resposta.
    if (resposta === 'pendente') return <CarregandoGota texto="Carregando o produto" />
    if (resposta === 'falhou') return <ErroDoProduto />
    return <NaoEncontradoPage />
  }
  // Itens prontos (carregadores, capinhas, embalagens) têm página própria, sem editor.
  if (!produto.personalizavel) return <PaginaProdutoPronto key={produto.id} produto={produto} />
  // A key reinicia o estado (personalização, ângulo) ao navegar para outro produto.
  return <PaginaProduto key={produto.id} produto={produto} />
}

function ErroDoProduto() {
  return (
    <main className={estadoStyles.pagina}>
      <title>Erro ao carregar · Layne Personalizados</title>
      <Logo variante="completa" className={estadoStyles.logo} />
      <h1 className={estadoStyles.titulo}>Não deu para carregar o produto</h1>
      <p className={estadoStyles.texto} role="alert">
        Verifique a sua conexão e tente de novo.
      </p>
      <Button onClick={recarregarCatalogo}>Tentar de novo</Button>
    </main>
  )
}

function PaginaProduto({ produto }: { produto: Produto }) {
  const [params] = useSearchParams()
  const carrinho = useCarrinhoDemo()
  // Só guarda a cor pedida (link ou clique); sem ela, vale a primeira com estoque, mesmo que o estoque chegue depois.
  const [corEscolhida, setCorEscolhida] = useState(() => params.get('cor'))
  const cor = produto.cores.find((c) => c.id === corEscolhida) ?? corInicial(produto)
  const [unidades, setUnidades] = useState(1)
  const [enviandoArte, setEnviandoArte] = useState(false)
  // O ref barra cliques em sequência antes do React redesenhar o botão desabilitado.
  const envioEmCurso = useRef(false)
  const previaRef = useRef<HTMLDivElement>(null)

  // A cor automática das letras acompanha a cor do produto na tela.
  const arte = useFluxoFacil(produto, corEscura(corDoCorpo(produto.arte, cor.hex)))
  const faixa = arte.faixa

  const permiteSemArte = produto.categoria === 'canecas'
  const semArte = permiteSemArte && arte.semArte

  const estoque = estoqueDe(produto, cor.id)

  function escolherCor(nova: CorProduto) {
    setCorEscolhida(nova.id)
    // A nova cor pode ter menos estoque que a quantidade já escolhida.
    const disponivel = estoqueDe(produto, nova.id)
    if (disponivel !== null) setUnidades((u) => Math.max(1, Math.min(u, disponivel)))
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

  /** 270° põe o meio da arte 360° (o lado oposto ao cabo) de frente. */
  function mostrarLado(lado: Lado) {
    irPara(lado === 'frente' ? 0 : lado === 'verso' ? 180 : 270)
  }

  const visivel = ladoVisivel(angulo)
  // De lado (cabo para frente ou para trás) nenhuma das abas fica marcada.
  const deLado = Math.abs(Math.cos((angulo * Math.PI) / 180)) < 0.2

  /* ---------- Compra ---------- */
  const nome = nomeCompleto(produto)
  const total = produto.precoCentavos * unidades
  const objeto = arteBase(produto.arte) === 'caneca' ? 'da caneca' : 'do produto'

  /** Foto do produto com a arte, no ângulo que melhor mostra os dois; devolve a prévia ao ângulo anterior. */
  async function fotografar(): Promise<string | undefined> {
    const palco = previaRef.current?.querySelector<HTMLElement>('[data-palco]')
    if (!palco || !faixa) return undefined
    const soVerso = arte.modo === 'frente-verso' && !arte.elementos.some((el) => el.lado === 'frente')
    // 360°: três quartos de volta, com a alça e a arte à vista.
    const alvo = arte.modo === 'volta' ? 315 : soVerso ? 180 : 0
    interagir()
    const anterior = anguloRef.current
    setAngulo(alvo)
    // Dois quadros: a prévia precisa redesenhar no ângulo novo.
    await new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto)))
    const foto = fotografarPeca(palco, faixa.largura, faixa.altura).catch(() => undefined)
    setAngulo(anterior)
    return foto
  }

  async function adicionar() {
    if (envioEmCurso.current) return
    // Confere o estoque antes de gerar e enviar a arte: não adianta subir arquivo de um pedido que será recusado.
    const semEstoque = carrinho.verificarEstoque(produto, cor, unidades)
    if (semEstoque) {
      carrinho.avisar(semEstoque, undefined, 'danger')
      return
    }
    envioEmCurso.current = true
    const temArte = arte.elementos.length > 0
    // "Só a caneca", ou nada na arte nem nas observações: o item entra liso na sacola.
    const liso = semArte || (!temArte && !arte.observacoes.trim())
    const detalhe = liso ? undefined : resumoArte(arte.elementos, arte.modo)
    let extras: ExtrasPersonalizacao | undefined = liso ? undefined : { observacoes: arte.observacoes }

    // Com arte: gera o PNG em alta, sobe para o R2 e só então entra na sacola.
    if (extras && faixa && temArte) {
      setEnviandoArte(true)
      try {
        const naPeca = await fotografar()
        const final = await exportarArteHD({
          faixa,
          // Lado sem nada preenchido não vira peça em branco na folha.
          lados: arte.ladosImpressos.filter((lado) => arte.elementos.some((el) => el.lado === lado)),
          elementos: arte.elementos,
        })
        const [chaveHd, chavePreview, originais] = await Promise.all([
          enviarRascunho(final.hd),
          enviarRascunho(final.preview),
          enviarOriginais(arte.elementos),
        ])
        extras = {
          ...extras,
          arte: { chaveHd, chavePreview, originais, miniatura: final.miniatura, naPeca, largura: final.largura, altura: final.altura, enviadaEm: Date.now() },
          designJson: designDoEditor(arte, produto.arte, final.impressao),
        }
        if (final.reduzida) carrinho.avisar('Sua arte foi gerada em resolução menor que 300 dpi neste aparelho.', undefined, 'warning')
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

  /** Quantidade e Adicionar: cada painel encaixa o bloco no próprio fim. */
  const blocoCompra = (antes?: ReactNode) => (
    <Compra
      unidades={unidades}
      onUnidades={setUnidades}
      totalCentavos={total}
      onAdicionar={() => void adicionar()}
      enviando={enviandoArte}
      desabilitado={!semArte && arte.carregando}
      estoque={estoque}
      antes={antes}
    />
  )

  return (
    <div className={styles.pagina}>
      <title>{`${nome}${semArte ? '' : ' personalizada'} · Layne Personalizados`}</title>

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
              <div ref={previaRef} className={styles.previa}>
              <Visualizador3D
                tipo={produto.arte}
                cor={cor}
                faixa={faixa}
                elementos={semArte ? SEM_ELEMENTOS : arte.elementos}
                ladosImpressos={semArte ? SEM_LADOS : arte.ladosImpressos}
                angulo={angulo}
                onAngulo={setAngulo}
                onInteragir={interagir}
              />
              </div>
              {faixa.plana ? (
                <p className={styles.dicaGiro}>
                  <span>Prévia aproximada da peça.</span>
                </p>
              ) : (
              <>
              <p className={styles.dicaGiro}>
                <svg width="44" height="16" viewBox="0 0 44 16" fill="none" aria-hidden="true">
                  <path d="M4 8c0-3 8-5 18-5s18 2 18 5-8 5-18 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M26 10l-4 3 4 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>
                  {semArte
                    ? `Arraste para girar · prévia aproximada ${objeto}`
                    : `Arraste para girar · prévia aproximada, a arte acompanha a curva ${objeto}`}
                </span>
              </p>
              <div className={styles.abas} role="group" aria-label="Lado da prévia">
                <button type="button" className={styles.aba} aria-pressed={!girando && !deLado && visivel === 'frente'} onClick={() => irPara(0)}>
                  Frente
                </button>
                <button type="button" className={styles.aba} aria-pressed={!girando && !deLado && visivel === 'verso'} onClick={() => irPara(180)}>
                  Verso
                </button>
                <button type="button" className={styles.aba} aria-pressed={girando} onClick={alternarGiro}>
                  Girar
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

          <fieldset className={styles.opcao}>
            <legend className={styles.rotulo}>Cor · {cor.nome}</legend>
            <div className={styles.cores}>
              {produto.cores.map((c) => (
                <label
                  key={c.id}
                  className={styles.cor}
                  data-esgotada={estoqueDe(produto, c.id) === 0 || undefined}
                  title={estoqueDe(produto, c.id) === 0 ? `${c.nome} (esgotada)` : c.nome}
                >
                  <input
                    type="radio"
                    name="cor-produto"
                    className={styles.corInput}
                    checked={c.id === cor.id}
                    onChange={() => escolherCor(c)}
                    // Clicar na cor já marcada também conta como escolha: o estoque que chegar depois não a troca.
                    onClick={() => escolherCor(c)}
                  />
                  <span
                    className={cx(styles.corPonto, c.translucida && styles.corTranslucida)}
                    style={estiloCor(c)}
                    aria-hidden="true"
                  />
                  <span className="sr-only">{estoqueDe(produto, c.id) === 0 ? `${c.nome} (esgotada)` : c.nome}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {faixa ? (
            <FluxoFacil
              fluxo={arte}
              permiteSemArte={permiteSemArte}
              cores={produto.cores}
              cor={cor}
              onCor={escolherCor}
              onMostrarLado={mostrarLado}
              compra={blocoCompra}
            />
          ) : (
            <>
              <p className={styles.semPersonalizacao}>Este item é vendido sem personalização.</p>
              {blocoCompra()}
            </>
          )}
        </aside>
        </div>
      </main>

      <AvisoFlutuante aviso={carrinho.aviso} />
    </div>
  )
}
