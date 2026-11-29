import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import type { CorProduto, TipoArte } from '../../../types/produto'
import { misturar } from '../../../utils/cor'
import { cx } from '../../../utils/texto'
import {
  centroLado,
  ladoVisivel,
  larguraLado,
  normalizarAngulo,
  type ElementoArte,
  type Faixa,
  type Fundo,
  type Lado,
} from '../personalizacao'
import { temParteAssimetrica } from '../parteAssimetrica'
import { carregarFontes, desenharFaixaPlana, desenharLado, projetarNoCilindro, type FaixaPlana } from '../projecaoCilindrica'
import { corDoCorpo } from '../modelosCaneca'
import { caminhoCoracao, ParteAssimetrica, ProdutoArte } from './ProdutoArte'
import { AlcasProduto, type EdicaoNoProduto } from './AlcasProduto'
import styles from './Visualizador3D.module.css'

const GRAUS_POR_PIXEL = 0.6
const PRETO = '#000000'
const BRANCO = '#FFFFFF'

const CENTRO_CANECA = 190
const RAIO_CANECA = 120
/** Meia espessura do traço do cabo. */
const MEIA_ESPESSURA_CABO = 15
/** Espessura do traço da alça de coração (mais fina que o cabo comum, para o furo aparecer). */
const ESPESSURA_CORACAO = 24

/** Corpo da caneca do layout V1 (viewBox 400 x 420), tingido com a cor do produto. */
function CanecaCorpo({ cor, interior = cor, id }: { cor: string; interior?: string; id: string }) {
  const escura = (p: number) => misturar(cor, PRETO, p)
  return (
    <>
      <defs>
        <linearGradient id={`${id}-corpo`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={escura(0.1)} />
          <stop offset="0.2" stopColor={escura(0.02)} />
          <stop offset="0.42" stopColor={misturar(cor, BRANCO, 0.07)} />
          <stop offset="0.7" stopColor={cor} />
          <stop offset="0.9" stopColor={escura(0.06)} />
          <stop offset="1" stopColor={escura(0.14)} />
        </linearGradient>
        {/* Sombra de chão: centro mais denso embaixo da caneca, sumindo suave nas pontas */}
        <radialGradient id={`${id}-chao`}>
          <stop offset="0" stopColor={PRETO} stopOpacity="0.28" />
          <stop offset="0.55" stopColor={PRETO} stopOpacity="0.12" />
          <stop offset="1" stopColor={PRETO} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="190" cy="388" rx="158" ry="16" fill={`url(#${id}-chao)`} />
      <path d="M70 70 L310 70 L310 360 Q310 384 190 384 Q70 384 70 360 Z" fill={`url(#${id}-corpo)`} />
      <ellipse cx="190" cy="70" rx="120" ry="22" fill={escura(0.07)} stroke={escura(0.18)} strokeWidth="2" />
      <ellipse cx="190" cy="72" rx="108" ry="17" fill={misturar(interior, PRETO, 0.15)} />
    </>
  )
}

/**
 * Cabo preso a um ponto fixo da superfície. Ele fica num plano que sai do eixo, então ao girar
 * a caneca a largura que vemos é proporcional ao seno do ângulo: encolhe até virar de perfil e
 * reaparece do outro lado (escala negativa = espelhado), acompanhando o resto da caneca.
 *
 * `soForaDoCorpo`: na cópia que fica NA FRENTE do corpo, mostra só o que sai da superfície. As
 * pontas arredondadas do traço ficam embutidas na caneca e não podem aparecer por cima dela.
 */
function CanecaAlca({
  cor,
  id,
  escalaX,
  coracao = false,
  soForaDoCorpo = false,
}: {
  cor: string
  id: string
  escalaX: number
  /** Alça em formato de coração (caneca com alça de coração). */
  coracao?: boolean
  soForaDoCorpo?: boolean
}) {
  const escura = (p: number) => misturar(cor, PRETO, p)
  // Só as coordenadas x encolhem (o traço mantém 30 de espessura): de perfil o cabo vira
  // uma faixa vertical, como seria visto de ponta.
  const x = (original: number) => (CENTRO_CANECA + escalaX * (original - CENTRO_CANECA)).toFixed(2)
  // Coração deitado: ponta (x = 348 - 14·3 = 306) embutida na lateral do corpo (x 310), curvas para fora até ~x 392.
  const d = coracao
    ? caminhoCoracao(x, 348, 212, 3, 4.4)
    : `M${x(300)} 130 C ${x(380)} 130 ${x(384)} 290 ${x(300)} 296`
  const espessura = coracao ? ESPESSURA_CORACAO : 2 * MEIA_ESPESSURA_CABO

  // A superfície do corpo, projetada, fica em CENTRO + sin(phi) * raio. De perfil (escala 0) o cabo
  // é uma faixa que cobre o corpo todo, então a margem do traço entra no recorte e some aos poucos.
  const limite = CENTRO_CANECA + escalaX * RAIO_CANECA
  const margem = (espessura / 2) * (1 - Math.abs(escalaX))
  const recorte = escalaX >= 0 ? { x: limite - margem, largura: 500 } : { x: -100, largura: limite + margem + 100 }

  return (
    <>
      <defs>
        <linearGradient id={`${id}-alca`} gradientUnits="userSpaceOnUse" x1={x(300)} y1="0" x2={x(coracao ? 388 : 372)} y2="0">
          <stop offset="0" stopColor={escura(0.16)} />
          <stop offset="1" stopColor={escura(0.34)} />
        </linearGradient>
        {soForaDoCorpo && (
          <clipPath id={`${id}-alca-fora`}>
            <rect x={recorte.x} y="0" width={recorte.largura} height="420" />
          </clipPath>
        )}
      </defs>
      <path
        d={d}
        fill="none"
        stroke={`url(#${id}-alca)`}
        strokeWidth={espessura}
        strokeLinecap="round"
        strokeLinejoin="round"
        clipPath={soForaDoCorpo ? `url(#${id}-alca-fora)` : undefined}
      />
    </>
  )
}

interface Visualizador3DProps {
  tipo: TipoArte
  cor: CorProduto
  faixa: Faixa
  /** Só os elementos que vão para a impressão, do fundo para o topo. */
  elementos: ElementoArte[]
  ladosImpressos: Lado[]
  /** Fundo que cobre a área de impressão de cada lado impresso. */
  fundo?: Fundo | null
  angulo: number
  onAngulo: (graus: number) => void
  /** A pessoa começou a arrastar (para parar o giro automático). */
  onInteragir?: () => void
  /** Liga a manipulação direta da arte sobre o produto (modo livre). */
  edicao?: EdicaoNoProduto
  className?: string
}

/**
 * Prévia 3D aproximada: a arte é uma faixa enrolada num cilindro e projetada em canvas, coluna de
 * pixels por coluna (veja projecaoCilindrica.ts), então texto e imagem "dão a volta" no produto.
 * Camadas, de baixo para cima: cabo atrás + corpo, arte (canvas), cabo na frente + tracejado.
 */
export function Visualizador3D({
  tipo,
  cor,
  faixa,
  elementos,
  ladosImpressos,
  fundo = null,
  angulo,
  onAngulo,
  onInteragir,
  edicao,
  className,
}: Visualizador3DProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const palcoRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const arraste = useRef<{ inicioX: number; angulo: number } | null>(null)
  const [arrastando, setArrastando] = useState(false)

  const { area, raio, centroX, largura, altura } = faixa
  const a = (normalizarAngulo(angulo) * Math.PI) / 180
  const visivel = ladoVisivel(angulo)
  // O cabo (u = C/4) está na posição de tela phi = 90° - a: à direita com a frente de frente.
  const phiAlca = Math.PI / 2 - a
  const escalaAlca = Math.sin(phiAlca)
  const alcaNaFrente = Math.cos(phiAlca) > 0
  // Cabo/canudo/aba dos produtos do catálogo: mesma matemática do cabo da caneca.
  const parteAssimetrica = !faixa.detalhado && temParteAssimetrica(tipo)
  const alcaCoracao = tipo === 'caneca-coracao'

  // Superfície do corpo projetada (centro + sen(phi) * raio): só o que fica além dela sai do produto.
  const limiteParte = centroX + escalaAlca * raio
  const margemParte = 4 * (1 - Math.abs(escalaAlca))
  const recorteParte =
    escalaAlca >= 0
      ? { x: limiteParte - margemParte, largura: largura }
      : { x: 0, largura: limiteParte + margemParte }

  /* ---------- Arte: faixa plana + projeção ---------- */

  const imagens = useRef(new Map<string, HTMLImageElement>())
  const [versao, setVersao] = useState(0)
  const [pxLargura, setPxLargura] = useState(0)
  // Faixa plana já desenhada e com o que ela usou: só é refeita quando algo disso muda (não a cada ângulo).
  const cache = useRef<{
    plano: FaixaPlana
    faixa: Faixa
    elementos: ElementoArte[]
    fundo: Fundo | null
    lados: Lado[]
    versao: number
  } | null>(null)

  // Fontes: o canvas só desenha o texto certo depois que elas carregam.
  useEffect(() => {
    let vivo = true
    void carregarFontes().then(() => vivo && setVersao((v) => v + 1))
    return () => {
      vivo = false
    }
  }, [])

  // Imagens: carrega uma vez por URL e redesenha quando ficam prontas.
  useEffect(() => {
    const urls = [...elementos.flatMap((el) => (el.tipo === 'imagem' ? [el.imagem.url] : [])), ...(fundo?.tipo === 'imagem' ? [fundo.imagem.url] : [])]
    for (const url of urls) {
      if (imagens.current.has(url)) continue
      const img = new Image()
      img.onload = () => setVersao((v) => v + 1)
      img.src = url
      imagens.current.set(url, img)
    }
  }, [elementos, fundo])

  // Tamanho do canvas em pixels do aparelho (nítido em telas de alta densidade).
  useLayoutEffect(() => {
    const palco = palcoRef.current
    if (!palco) return
    const medir = () => setPxLargura(Math.max(1, Math.round(palco.clientWidth * (window.devicePixelRatio || 1))))
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(palco)
    return () => observador.disconnect()
  }, [])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || pxLargura <= 0) return
    const pxAltura = Math.round((pxLargura * altura) / largura)
    if (canvas.width !== pxLargura || canvas.height !== pxAltura) {
      canvas.width = pxLargura
      canvas.height = pxAltura
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Peça plana: não há o que projetar, a arte é desenhada direto na área.
    if (faixa.plana) {
      const K = pxLargura / largura
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.translate(0, area.y * K)
      for (const lado of ladosImpressos) {
        desenharLado(ctx, {
          faixa,
          lado,
          x: area.x * K,
          largura: area.w * K,
          altura: area.h * K,
          K,
          elementos,
          fundo,
          imagem: (url) => imagens.current.get(url),
        })
      }
      ctx.restore()
      return
    }

    let atual = cache.current
    if (
      !atual ||
      atual.faixa !== faixa ||
      atual.elementos !== elementos ||
      atual.fundo !== fundo ||
      atual.lados !== ladosImpressos ||
      atual.versao !== versao
    ) {
      atual = {
        plano: desenharFaixaPlana({ faixa, lados: ladosImpressos, elementos, fundo, imagem: (url) => imagens.current.get(url) }),
        faixa,
        elementos,
        fundo,
        lados: ladosImpressos,
        versao,
      }
      cache.current = atual
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    projetarNoCilindro(ctx, atual.plano, faixa, a, pxLargura / largura)
  }, [faixa, area, elementos, fundo, ladosImpressos, versao, a, pxLargura, altura, largura])

  /* ---------- Área de impressão em coordenadas de tela ---------- */

  // Onde cada lado impresso aparece no cilindro neste ângulo (só a metade visível). `esq` e `dir` dizem
  // se a borda é a borda real da área (e não o contorno do produto), para desenhar só as linhas certas.
  const trechos = ladosImpressos.flatMap((lado) => {
    const larguraDoLado = larguraLado(faixa, lado)
    const inicio = (centroLado(faixa, lado) - larguraDoLado / 2) / raio - a
    return [-2 * Math.PI, 0, 2 * Math.PI].flatMap((volta) => {
      const ini = inicio + volta
      const fim = ini + larguraDoLado / raio
      const de = Math.max(ini, -Math.PI / 2)
      const ate = Math.min(fim, Math.PI / 2)
      if (ate <= de) return []
      const x0 = centroX + raio * Math.sin(de)
      return [
        {
          chave: `${lado}${volta}`,
          x: x0,
          w: centroX + raio * Math.sin(ate) - x0,
          esq: ini >= -Math.PI / 2,
          dir: fim <= Math.PI / 2,
        },
      ]
    })
  })

  function iniciar(evento: PointerEvent<HTMLDivElement>) {
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arraste.current = { inicioX: evento.clientX, angulo }
    setArrastando(true)
    onInteragir?.()
  }

  function mover(evento: PointerEvent<HTMLDivElement>) {
    const atual = arraste.current
    if (!atual) return
    // Arrastar para a direita gira o produto para a direita (a arte acompanha o dedo).
    onAngulo(normalizarAngulo(atual.angulo - (evento.clientX - atual.inicioX) * GRAUS_POR_PIXEL))
  }

  function soltar() {
    arraste.current = null
    setArrastando(false)
  }

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const mapa: Record<string, number> = {
      ArrowLeft: angulo + 15,
      ArrowRight: angulo - 15,
      Home: 0,
      End: 180,
    }
    if (!(evento.key in mapa)) return
    evento.preventDefault()
    onInteragir?.()
    onAngulo(normalizarAngulo(mapa[evento.key]))
  }

  const graus = Math.round(normalizarAngulo(angulo))
  const viewBox = `0 0 ${largura} ${altura}`

  return (
    <div
      className={cx(styles.moldura, className)}
      style={{ aspectRatio: `${largura} / ${altura}`, '--proporcao': largura / altura, maxWidth: faixa.detalhado ? `${largura}px` : undefined } as CSSProperties}
    >
    <div
      ref={palcoRef}
      className={cx(styles.palco, arrastando && styles.arrastando)}
      role={faixa.plana ? 'img' : 'slider'}
      tabIndex={faixa.plana ? undefined : 0}
      aria-label={faixa.plana ? 'Prévia da peça' : 'Girar a prévia do produto'}
      {...(!faixa.plana && {
        'aria-valuemin': 0,
        'aria-valuemax': 359,
        'aria-valuenow': graus,
        'aria-valuetext': `${graus} graus, mostrando ${visivel === 'frente' ? 'a frente' : 'o verso'}`,
      })}
      onPointerDown={faixa.plana ? undefined : iniciar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onKeyDown={faixa.plana ? undefined : teclado}
    >
      {/* Camada de baixo: cabo (sempre atrás do corpo), corpo e véu da área de impressão */}
      <svg className={styles.camada} viewBox={viewBox} aria-hidden="true" focusable="false">
        {faixa.detalhado && (
          <>
            <CanecaAlca cor={cor.hex} id={`${id}-b`} escalaX={escalaAlca} coracao={alcaCoracao} />
            <CanecaCorpo cor={corDoCorpo(tipo, cor.hex)} interior={cor.hex} id={id} />
          </>
        )}
        {/* A parte assimétrica fica sempre atrás do corpo; quando vira para a frente, a cópia de cima mostra só o que sai da superfície */}
        {parteAssimetrica && <ParteAssimetrica tipo={tipo} cor={cor} escalaX={escalaAlca} />}
      </svg>
      {!faixa.detalhado && (
        <div className={styles.base}>
          <ProdutoArte tipo={tipo} cor={cor} impressao={faixa.impressao} className={styles.arte} semParteAssimetrica={parteAssimetrica} />
        </div>
      )}
      <svg className={styles.camada} viewBox={viewBox} aria-hidden="true" focusable="false">
        {trechos.map((t) => (
          <rect key={t.chave} x={t.x} y={area.y} width={t.w} height={area.h} rx="6" className={styles.veu} />
        ))}
      </svg>

      {/* A arte do cliente, projetada no cilindro */}
      <canvas ref={canvasRef} className={styles.arteCanvas} aria-hidden="true" />

      {/* Camada de cima: cabo virado para quem olha e tracejado da área */}
      <svg className={styles.camada} viewBox={viewBox} aria-hidden="true" focusable="false">
        {faixa.detalhado && alcaNaFrente && (
          <CanecaAlca cor={cor.hex} id={`${id}-f`} escalaX={escalaAlca} coracao={alcaCoracao} soForaDoCorpo />
        )}
        {parteAssimetrica && alcaNaFrente && (
          <>
            <defs>
              <clipPath id={`${id}-parte-fora`}>
                <rect x={recorteParte.x} y="0" width={recorteParte.largura} height={altura} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${id}-parte-fora)`}>
              <ParteAssimetrica tipo={tipo} cor={cor} escalaX={escalaAlca} />
            </g>
          </>
        )}
        {trechos.map((t) => {
          const { y, h } = { y: area.y, h: area.h }
          if (t.esq && t.dir) {
            return <rect key={t.chave} x={t.x} y={y} width={t.w} height={h} rx="6" className={styles.areaImpressao} />
          }
          // A borda do produto não leva traço: só as linhas de cima e de baixo e a lateral que é real.
          const x1 = t.x + t.w
          const d = [
            `M${t.x} ${y}H${x1}`,
            `M${t.x} ${y + h}H${x1}`,
            t.esq ? `M${t.x} ${y}V${y + h}` : '',
            t.dir ? `M${x1} ${y}V${y + h}` : '',
          ].join('')
          return <path key={t.chave} d={d} className={styles.areaImpressao} />
        })}
      </svg>
    </div>

      {edicao && <AlcasProduto {...edicao} faixa={faixa} elementos={elementos} angulo={a} />}
    </div>
  )
}
