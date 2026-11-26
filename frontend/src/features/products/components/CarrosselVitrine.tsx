import { useState, type CSSProperties } from 'react'
import { Icone } from '../../../components/ui/Icone'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { cx } from '../../../utils/texto'
import type { FotoVitrine } from '../fotosVitrine'
import styles from './CarrosselVitrine.module.css'

/** Segundos por foto: define a velocidade sem depender de quantas fotos existem. */
const SEGUNDOS_POR_FOTO = 6

interface CarrosselVitrineProps {
  fotos: FotoVitrine[]
  className?: string
}

/**
 * Vitrine em movimento contínuo (loop sem emendas): duas colunas verticais em sentidos
 * opostos no desktop e uma faixa horizontal no celular. Pausa no hover e no botão
 * (movimento contínuo precisa de controle, WCAG 2.2.2); fica parada para quem prefere menos movimento.
 */
export function CarrosselVitrine({ fotos, className }: CarrosselVitrineProps) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const menosMovimento = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [pausadoPelaPessoa, setPausadoPelaPessoa] = useState(false)

  const faixas = desktop ? [fotos.filter((_, i) => i % 2 === 0), fotos.filter((_, i) => i % 2 === 1)] : [fotos]

  return (
    <div
      className={cx(styles.carrossel, desktop ? styles.vertical : styles.horizontal, className)}
      data-pausado={menosMovimento || pausadoPelaPessoa}
      role="group"
      aria-label="Exemplos de produtos personalizados"
    >
      {!menosMovimento && (
        <button
          type="button"
          className={styles.pausa}
          aria-pressed={pausadoPelaPessoa}
          onClick={() => setPausadoPelaPessoa((p) => !p)}
        >
          <Icone nome={pausadoPelaPessoa ? 'tocar' : 'pausar'} tamanho={18} />
          <span className="sr-only">Pausar a vitrine</span>
        </button>
      )}
      {faixas.map((faixa, indice) => (
        <div key={indice} className={styles.faixa}>
          <ul
            className={cx(styles.trilho, indice === 1 && styles.reverso)}
            style={{ '--duracao': `${faixa.length * SEGUNDOS_POR_FOTO}s` } as CSSProperties}
          >
            {/* A lista é repetida para o loop não ter emenda; a cópia fica oculta para leitores de tela. */}
            {[...faixa, ...faixa].map((foto, i) => {
              const copia = i >= faixa.length
              return (
                <li key={`${foto.id}-${i}`} className={styles.item} aria-hidden={copia || undefined}>
                  <img
                    className={styles.foto}
                    src={foto.src}
                    srcSet={`${foto.src} 400w, ${foto.src2x} 800w`}
                    sizes="(min-width: 1024px) 240px, 160px"
                    width={400}
                    height={500}
                    alt={copia ? '' : foto.alt}
                    loading={copia ? 'lazy' : 'eager'}
                    decoding="async"
                    draggable={false}
                  />
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}
