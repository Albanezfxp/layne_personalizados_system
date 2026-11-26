import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icone } from '../../../components/ui/Icone'
import type { CorProduto, Produto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { slidesDe, type Slide } from '../fotos'
import { FotoSimulada } from './ImagemProduto'
import styles from './GaleriaProduto.module.css'

/*
 * Galeria de fotos dos itens prontos.
 * Celular: desliza com o dedo (scroll-snap); desktop: setas e miniaturas.
 * Ampliar só ao tocar/clicar, numa tela cheia (modal). Trocar a cor revela as fotos novas num círculo que cresce
 * a partir do produto, por cima das fotos da cor anterior.
 */

function ConteudoSlide({ slide, produto, cor }: { slide: Slide; produto: Produto; cor: CorProduto }) {
  if (slide.tipo === 'foto') {
    return <img className={styles.imagem} src={slide.foto.src} alt={slide.foto.alt} decoding="async" draggable={false} />
  }
  return (
    <>
      <FotoSimulada tipo={produto.arte} cor={cor} tomada={slide.tomada} className={styles.imagem} />
      <span className="sr-only">{slide.alt}</span>
    </>
  )
}

interface GaleriaProdutoProps {
  produto: Produto
  cor: CorProduto
  nome: string
  /** Selos sobre a foto (pronta entrega, mais vendido). */
  sobreposicao?: ReactNode
}

export function GaleriaProduto({ produto, cor, nome, sobreposicao }: GaleriaProdutoProps) {
  // Guarda a cor anterior para deixá-la por baixo enquanto a nova é revelada.
  const [cores, setCores] = useState<{ atual: CorProduto; anterior: CorProduto | null }>({ atual: cor, anterior: null })
  if (cores.atual.id !== cor.id) setCores({ atual: cor, anterior: cores.atual })

  return (
    <GaleriaDaCor
      key={cor.id}
      produto={produto}
      cor={cor}
      anterior={cores.anterior}
      nome={nome}
      sobreposicao={sobreposicao}
    />
  )
}

interface GaleriaDaCorProps extends GaleriaProdutoProps {
  anterior: CorProduto | null
}

function GaleriaDaCor({ produto, cor, anterior, nome, sobreposicao }: GaleriaDaCorProps) {
  const slides = slidesDe(produto, cor, nome)
  const slidesAnteriores = anterior ? slidesDe(produto, anterior, nome) : []
  const [indice, setIndice] = useState(0)
  const [ampliada, setAmpliada] = useState(false)
  const trilho = useRef<HTMLUListElement>(null)
  const dialogo = useRef<HTMLDialogElement>(null)
  const total = slides.length

  function aoRolar() {
    const el = trilho.current
    if (!el || el.clientWidth === 0) return
    const novo = Math.round(el.scrollLeft / el.clientWidth)
    if (novo !== indice) setIndice(Math.min(total - 1, Math.max(0, novo)))
  }

  function irPara(i: number) {
    const alvo = (i + total) % total
    setIndice(alvo)
    const el = trilho.current
    if (!el) return
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: alvo * el.clientWidth, behavior: reduzir || ampliada ? 'auto' : 'smooth' })
  }

  function abrir(i: number) {
    irPara(i)
    setAmpliada(true)
    dialogo.current?.showModal()
  }

  function fechar() {
    dialogo.current?.close()
  }

  // Setas do teclado na tela cheia.
  useEffect(() => {
    if (!ampliada) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') irPara(indice + 1)
      if (e.key === 'ArrowLeft') irPara(indice - 1)
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  })

  return (
    <div className={styles.galeria}>
      <div className={styles.palco}>
        {slidesAnteriores[0] && anterior && (
          <div className={styles.anterior} aria-hidden="true">
            <ConteudoSlide slide={slidesAnteriores[0]} produto={produto} cor={anterior} />
          </div>
        )}

        <div className={cx(styles.revelar, anterior && styles.animar)}>
          <ul
            ref={trilho}
            className={styles.trilho}
            onScroll={aoRolar}
            aria-label={`Fotos de ${nome}`}
            aria-roledescription="carrossel"
          >
            {slides.map((slide, i) => (
              <li key={i} className={styles.slide} aria-roledescription="foto" aria-label={`${i + 1} de ${total}`}>
                <button
                  type="button"
                  className={styles.ampliar}
                  onClick={() => abrir(i)}
                  tabIndex={i === indice ? 0 : -1}
                  aria-label={`Ampliar foto ${i + 1} de ${total}`}
                >
                  <ConteudoSlide slide={slide} produto={produto} cor={cor} />
                </button>
              </li>
            ))}
          </ul>
        </div>

        {sobreposicao && <div className={styles.sobreposicao}>{sobreposicao}</div>}

        {total > 1 && (
          <>
            <button type="button" className={cx(styles.seta, styles.setaEsq)} onClick={() => irPara(indice - 1)} aria-label="Foto anterior">
              <Icone nome="chevron-esquerda" tamanho={20} />
            </button>
            <button type="button" className={cx(styles.seta, styles.setaDir)} onClick={() => irPara(indice + 1)} aria-label="Próxima foto">
              <Icone nome="chevron-direita" tamanho={20} />
            </button>
            <span className={styles.contador} aria-live="polite">
              {indice + 1}/{total}
            </span>
          </>
        )}
        <span className={styles.dicaZoom} aria-hidden="true">
          <Icone nome="busca" tamanho={14} />
          Ampliar
        </span>
      </div>

      {total > 1 && (
        <div className={styles.miniaturas} role="group" aria-label="Escolher foto">
          {slides.map((slide, i) => (
            <button
              key={i}
              type="button"
              className={styles.miniatura}
              aria-current={i === indice || undefined}
              aria-label={`Foto ${i + 1} de ${total}`}
              onClick={() => irPara(i)}
            >
              <ConteudoSlide slide={slide} produto={produto} cor={cor} />
            </button>
          ))}
        </div>
      )}

      <dialog
        ref={dialogo}
        className={styles.telaCheia}
        aria-label={`Fotos de ${nome}, ${indice + 1} de ${total}`}
        onClose={() => setAmpliada(false)}
        onClick={(e) => {
          // Clique no fundo escuro (fora da foto) fecha.
          if (e.target === e.currentTarget) fechar()
        }}
      >
        {ampliada && (
          <>
            <div className={styles.telaFoto}>
              <ConteudoSlide slide={slides[indice]} produto={produto} cor={cor} />
            </div>
            <button type="button" className={styles.fechar} onClick={fechar} aria-label="Fechar fotos">
              <Icone nome="fechar" tamanho={22} />
            </button>
            {total > 1 && (
              <div className={styles.telaNavegacao}>
                <button type="button" onClick={() => irPara(indice - 1)} aria-label="Foto anterior">
                  <Icone nome="chevron-esquerda" tamanho={22} />
                </button>
                <span>
                  {indice + 1} / {total}
                </span>
                <button type="button" onClick={() => irPara(indice + 1)} aria-label="Próxima foto">
                  <Icone nome="chevron-direita" tamanho={22} />
                </button>
              </div>
            )}
          </>
        )}
      </dialog>
    </div>
  )
}
