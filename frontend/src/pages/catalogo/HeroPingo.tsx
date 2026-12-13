import { useEffect, useRef, useState, type AnimationEvent, type MouseEvent } from 'react'
import { FOTOS_VITRINE } from '../../features/products/fotosVitrine'
import { cx } from '../../utils/texto'
import styles from './HeroPingo.module.css'

/** Ordem das fotos na fileira do rodapé (da esquerda para a direita). */
const FILEIRA = ['copos-festa', 'caneca-coracoes', 'copo-termico', 'squeeze', 'caneca-taca']
const FOTOS = FILEIRA.flatMap((id) => FOTOS_VITRINE.filter((foto) => foto.id === id))

/** Uma camada por cor de tinta (as cores ficam no CSS). */
const CORES = ['rosa', 'azul', 'amarelo', 'verde']

/**
 * Hero do catálogo: o ponto final do título é um pingo de tinta que cai e tinge o fundo,
 * trocando de cor a cada queda. Fica parado para quem prefere menos movimento.
 */
export function HeroPingo({ onPersonalizar }: { onPersonalizar: () => void }) {
  const heroRef = useRef<HTMLElement>(null)
  const [naTela, setNaTela] = useState(true)

  useEffect(() => {
    const hero = heroRef.current
    if (!hero) return
    const observador = new IntersectionObserver(([entrada]) => setNaTela(entrada.isIntersecting))
    observador.observe(hero)
    return () => observador.disconnect()
  }, [])

  // A mancha que começa agora vai para a frente das anteriores. Um ajuste por queda: animar
  // z-index no CSS faria o navegador recalcular estilos a cada quadro.
  const camada = useRef(0)
  function trazerParaFrente(evento: AnimationEvent<HTMLSpanElement>) {
    evento.currentTarget.style.zIndex = String(++camada.current)
  }

  function irParaProdutos(evento: MouseEvent) {
    evento.preventDefault()
    onPersonalizar()
  }

  return (
    <section ref={heroRef} className={cx(styles.hero, !naTela && styles.pausado)} aria-labelledby="titulo-catalogo">
      <div className={styles.conteudo}>
        <h1 id="titulo-catalogo" className={styles.titulo}>
          Do seu <span className={styles.fim}>jeito</span>
          <span className="sr-only">.</span>
          <span className={styles.ponto} aria-hidden="true">
            <span className={styles.tintas}>
              {CORES.map((cor) => (
                <span
                  key={cor}
                  className={styles.mancha}
                  onAnimationStart={trazerParaFrente}
                  onAnimationIteration={trazerParaFrente}
                />
              ))}
            </span>
            <span className={styles.queda}>
              {CORES.map((cor) => (
                <span key={cor} className={styles.gota} />
              ))}
            </span>
          </span>
        </h1>
        <p className={styles.lead}>
          Canecas, copos, garrafas e azulejos com o seu nome, a sua foto ou a sua logo. Você cria a arte e vê como
          fica no produto antes de pedir.
        </p>
        <div className={styles.acoes}>
          <a href="#produtos" className={styles.botao} onClick={irParaProdutos}>
            Personalizar agora
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
          <p className={styles.garantias}>Pix ou cartão · Envio ou retirada</p>
        </div>
      </div>

      <div className={styles.fotos} aria-hidden="true">
        {FOTOS.map((foto) => (
          <img
            key={foto.id}
            className={styles.foto}
            src={foto.src}
            srcSet={`${foto.src} 400w, ${foto.src2x} 800w`}
            sizes="(min-width: 1024px) 190px, 30vw"
            width={190}
            height={240}
            alt=""
          />
        ))}
      </div>
    </section>
  )
}
