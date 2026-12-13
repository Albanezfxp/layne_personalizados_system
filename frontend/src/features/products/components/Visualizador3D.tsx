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
  type Lado,
} from '../personalizacao'
import { temParteAssimetrica } from '../parteAssimetrica'
import { carregarFontes, desenharFaixaPlana, desenharLado, projetarNoCilindro, type FaixaPlana } from '../projecaoCilindrica'
import { ALCA_E_INTERIOR_DE_COR, corDoCorpo, corDoInterior } from '../modelosCaneca'
import { caminhoCoracao, FiltroGlitter, ParteAssimetrica, pescocosCoracao, ProdutoArte } from './ProdutoArte'
import styles from './Visualizador3D.module.css'

const GRAUS_POR_PIXEL = 0.6
const PRETO = '#000000'
const BRANCO = '#FFFFFF'

const CENTRO_CANECA = 190
/** Corpo da caneca do layout V1. */
const CORPO_3D = 'M70 70 L310 70 L310 360 Q310 384 190 384 Q70 384 70 360 Z'
const RAIO_CANECA = 120
/** Meia espessura do traço do cabo. */
const MEIA_ESPESSURA_CABO = 15
/** Espessura do traço da alça de coração (mais fina que o cabo comum, como na foto). */
const ESPESSURA_CORACAO = 21
/** Até onde vai o degradê do pescoço branco das alças coloridas (a lateral do corpo fica em x = 310). */
const FIM_PESCOCO = 324
/**
 * Alça de coração neste desenho: [onde nasce, junção de cima, junção de baixo, alcance]. Ocupa
 * cerca de metade da altura do corpo, como na foto. Na largura ela passa um pouco do viewBox
 * quando a caneca gira (as camadas têm overflow visível).
 */
const CORACAO_3D = [300, 132, 288, 108] as const
/** Corte do lobo pequeno em que o pescoço branco termina (x ≈ 318). */
const T_PESCOCO_CORACAO = 0.305
/** Grão do glitter neste desenho (viewBox 400): cada pontinho com ~1% da largura do corpo, como na foto. */
const FREQUENCIA_GLITTER = 0.5
/** Alça da caneca com glitter: na foto, ~10% da largura do corpo. */
const ESPESSURA_GLITTER = 24

/** Corpo da caneca do layout V1 (viewBox 400 x 420), tingido com a cor do produto. */
function CanecaCorpo({ cor, interior = cor, id, glitter = false }: { cor: string; interior?: string; id: string; glitter?: boolean }) {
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
        {glitter && <FiltroGlitter id={`${id}-glitter`} frequencia={FREQUENCIA_GLITTER} />}
      </defs>
      <ellipse cx="190" cy="388" rx="158" ry="16" fill={`url(#${id}-chao)`} />
      <path d={CORPO_3D} fill={`url(#${id}-corpo)`} />
      <ellipse cx="190" cy="70" rx="120" ry="22" fill={escura(0.07)} stroke={escura(0.18)} strokeWidth="2" />
      {glitter && (
        <g fill={BRANCO} filter={`url(#${id}-glitter)`}>
          <path d={CORPO_3D} />
          <ellipse cx="190" cy="70" rx="120" ry="22" />
        </g>
      )}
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
  pescocoBranco = false,
  glitter = false,
  soForaDoCorpo = false,
}: {
  cor: string
  id: string
  escalaX: number
  /** Alça em formato de coração (caneca com alça de coração). */
  coracao?: boolean
  /** Alça colorida que sai do corpo por um pescoço branco curto (porcelana com alça de cor). */
  pescocoBranco?: boolean
  glitter?: boolean
  soForaDoCorpo?: boolean
}) {
  const escura = (p: number) => misturar(cor, PRETO, p)
  // Só as coordenadas x encolhem (o traço mantém 30 de espessura): de perfil o cabo vira
  // uma faixa vertical, como seria visto de ponta.
  const x = (original: number) => (CENTRO_CANECA + escalaX * (original - CENTRO_CANECA)).toFixed(2)
  // Glitter (foto): "D" alto, junções a 14,5% e 66% da altura do corpo, braço de cima quase reto.
  const d = coracao
    ? caminhoCoracao(x, ...CORACAO_3D)
    : glitter
      ? `M${x(300)} 116 C ${x(360)} 110 ${x(386)} 140 ${x(386)} 190 C ${x(386)} 245 ${x(360)} 280 ${x(300)} 277`
      : `M${x(300)} 130 C ${x(380)} 130 ${x(384)} 290 ${x(300)} 296`
  const espessura = coracao ? ESPESSURA_CORACAO : glitter ? ESPESSURA_GLITTER : 2 * MEIA_ESPESSURA_CABO
  // Pescoço branco: o começo de cada braço, até um pouco depois da lateral do corpo (x 310). No
  // cabo comum são as pontas da própria curva, cortadas em t = 0,11 de cada lado (de Casteljau).
  const pescocos = coracao
    ? pescocosCoracao(x, ...CORACAO_3D, T_PESCOCO_CORACAO)
    : `M${x(300)} 130 C${x(308.8)} 130 ${x(316.68)} 131.94 ${x(323.6)} 134.2` +
      `M${x(300)} 296 C${x(309.24)} 295.34 ${x(317.42)} 292.82 ${x(324.5)} 288.85`

  // A superfície do corpo, projetada, fica em CENTRO + sin(phi) * raio. De perfil (escala 0) o cabo
  // é uma faixa que cobre o corpo todo, então a margem do traço entra no recorte e some aos poucos.
  const limite = CENTRO_CANECA + escalaX * RAIO_CANECA
  const margem = (espessura / 2) * (1 - Math.abs(escalaX))
  const recorte = escalaX >= 0 ? { x: limite - margem, largura: 500 } : { x: -100, largura: limite + margem + 100 }

  return (
    <>
      <defs>
        <linearGradient id={`${id}-alca`} gradientUnits="userSpaceOnUse" x1={x(300)} y1="0" x2={x(coracao ? 405 : 372)} y2="0">
          {/* No glitter a alça tem o tom do corpo (o material espalha a luz, quase não escurece) */}
          <stop offset="0" stopColor={escura(glitter ? 0.04 : 0.16)} />
          <stop offset="1" stopColor={escura(glitter ? 0.16 : 0.34)} />
        </linearGradient>
        {pescocoBranco && (
          <linearGradient id={`${id}-pescoco`} gradientUnits="userSpaceOnUse" x1={x(300)} y1="0" x2={x(FIM_PESCOCO)} y2="0">
            <stop offset="0" stopColor={misturar(BRANCO, PRETO, 0.16)} />
            <stop offset="1" stopColor={misturar(BRANCO, PRETO, 0.08)} />
          </linearGradient>
        )}
        {glitter && <FiltroGlitter id={`${id}-glitter`} frequencia={FREQUENCIA_GLITTER} comOriginal />}
        {soForaDoCorpo && (
          <clipPath id={`${id}-alca-fora`}>
            <rect x={recorte.x} y="0" width={recorte.largura} height="420" />
          </clipPath>
        )}
      </defs>
      <g clipPath={soForaDoCorpo ? `url(#${id}-alca-fora)` : undefined}>
        <path
          d={d}
          fill="none"
          stroke={`url(#${id}-alca)`}
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={glitter ? `url(#${id}-glitter)` : undefined}
        />
        {pescocoBranco && <path d={pescocos} fill="none" stroke={`url(#${id}-pescoco)`} strokeWidth={espessura} strokeLinecap="butt" />}
      </g>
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
  angulo: number
  onAngulo: (graus: number) => void
  /** A pessoa começou a arrastar (para parar o giro automático). */
  onInteragir?: () => void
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
  angulo,
  onAngulo,
  onInteragir,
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
  const glitter = tipo === 'caneca-glitter'
  const modeloAlca = { coracao: alcaCoracao, pescocoBranco: ALCA_E_INTERIOR_DE_COR.has(tipo), glitter }
  // No glitter a alça é do mesmo material do corpo (mesmo tom); nos outros, é a cor escolhida.
  const corAlca = glitter ? corDoCorpo(tipo, cor.hex) : cor.hex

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
    const urls = elementos.flatMap((el) => (el.tipo === 'imagem' ? [el.imagem.url] : []))
    for (const url of urls) {
      if (imagens.current.has(url)) continue
      const img = new Image()
      img.onload = () => setVersao((v) => v + 1)
      img.src = url
      imagens.current.set(url, img)
    }
  }, [elementos])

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
      atual.lados !== ladosImpressos ||
      atual.versao !== versao
    ) {
      atual = {
        plano: desenharFaixaPlana({ faixa, lados: ladosImpressos, elementos, imagem: (url) => imagens.current.get(url) }),
        faixa,
        elementos,
        lados: ladosImpressos,
        versao,
      }
      cache.current = atual
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    projetarNoCilindro(ctx, atual.plano, faixa, a, pxLargura / largura)
  }, [faixa, area, elementos, ladosImpressos, versao, a, pxLargura, altura, largura])

  /* ---------- Área de impressão em coordenadas de tela ---------- */

  // Onde cada lado impresso aparece no cilindro neste ângulo (só a metade visível). `esq` e `dir` dizem
  // se a borda é a borda real da área (e não o contorno do produto), para desenhar só as linhas certas.
  const trechos = ladosImpressos.flatMap((lado) => {
    const larguraDoLado = lado === 'volta' ? faixa.arcoVolta : larguraLado(faixa, lado)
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
          de,
          ate,
          x: x0,
          w: centroX + raio * Math.sin(ate) - x0,
          esq: ini >= -Math.PI / 2,
          dir: fim <= Math.PI / 2,
        },
      ]
    })
  })

  /** Contorno de um trecho da arte 360°, acompanhando a boca e o fundo curvos. */
  function contornoCurvo(t: (typeof trechos)[number], curva: { topo: number; base: number }) {
    const PASSOS = 24
    const ponto = (i: number, y: number, desce: number) => {
      const phi = t.de + ((t.ate - t.de) * i) / PASSOS
      return `${(centroX + raio * Math.sin(phi)).toFixed(2)} ${(y + desce * Math.cos(phi)).toFixed(2)}`
    }
    const indices = Array.from({ length: PASSOS + 1 }, (_, i) => i)
    const cima = indices.map((i) => ponto(i, area.y, curva.topo))
    const baixo = indices.map((i) => ponto(i, area.y + area.h, curva.base))
    return {
      cheio: `M${[...cima, ...[...baixo].reverse()].join('L')}Z`,
      // A borda do produto não leva traço: só as laterais que são o começo ou o fim da arte.
      traco: [
        `M${cima.join('L')}`,
        `M${baixo.join('L')}`,
        t.esq ? `M${cima[0]}L${baixo[0]}` : '',
        t.dir ? `M${cima[PASSOS]}L${baixo[PASSOS]}` : '',
      ].join(''),
    }
  }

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
      className={cx(styles.moldura, alcaCoracao && styles.alcaLarga, className)}
      style={{ aspectRatio: `${largura} / ${altura}`, '--proporcao': largura / altura, maxWidth: faixa.detalhado ? `${largura}px` : undefined } as CSSProperties}
    >
    <div
      ref={palcoRef}
      data-palco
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
            <CanecaAlca cor={corAlca} id={`${id}-b`} escalaX={escalaAlca} {...modeloAlca} />
            <CanecaCorpo cor={corDoCorpo(tipo, cor.hex)} interior={corDoInterior(tipo, cor.hex)} id={id} glitter={glitter} />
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
        {trechos.map((t) =>
          faixa.curva ? (
            <path key={t.chave} d={contornoCurvo(t, faixa.curva).cheio} data-guia className={styles.veu} />
          ) : (
            <rect key={t.chave} x={t.x} y={area.y} width={t.w} height={area.h} rx="6" data-guia className={styles.veu} />
          ),
        )}
      </svg>

      {/* A arte do cliente, projetada no cilindro */}
      <canvas ref={canvasRef} className={styles.arteCanvas} aria-hidden="true" />

      {/* Camada de cima: cabo virado para quem olha e tracejado da área */}
      <svg className={styles.camada} viewBox={viewBox} aria-hidden="true" focusable="false">
        {faixa.detalhado && alcaNaFrente && (
          <CanecaAlca cor={corAlca} id={`${id}-f`} escalaX={escalaAlca} {...modeloAlca} soForaDoCorpo />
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
          if (faixa.curva) return <path key={t.chave} d={contornoCurvo(t, faixa.curva).traco} data-guia className={styles.areaImpressao} />
          const { y, h } = { y: area.y, h: area.h }
          if (t.esq && t.dir) {
            return <rect key={t.chave} x={t.x} y={y} width={t.w} height={h} rx="6" data-guia className={styles.areaImpressao} />
          }
          // A borda do produto não leva traço: só as linhas de cima e de baixo e a lateral que é real.
          const x1 = t.x + t.w
          const d = [
            `M${t.x} ${y}H${x1}`,
            `M${t.x} ${y + h}H${x1}`,
            t.esq ? `M${t.x} ${y}V${y + h}` : '',
            t.dir ? `M${x1} ${y}V${y + h}` : '',
          ].join('')
          return <path key={t.chave} d={d} data-guia className={styles.areaImpressao} />
        })}
      </svg>
    </div>

    </div>
  )
}
