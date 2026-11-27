import { useId } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../utils/texto'
import styles from './CarregandoGota.module.css'

const GOTA = 'M12 1.5C12 1.5 3 13.2 3 20.2a9 9 0 0 0 18 0C21 13.2 12 1.5 12 1.5z'

interface CarregandoGotaProps {
  /** O que está sendo carregado, ex.: "Buscando o seu pedido". */
  texto: string
  /**
   * Carregamento dentro de um componente que já está na tela. 'bloco': ainda não há
   * conteúdo, ocupa o lugar dele. 'sobre': cobre e desfoca o conteúdo do pai, que
   * precisa de `position: relative`. Sem `local`, é tela nova: cobre a página.
   */
  local?: 'bloco' | 'sobre'
}

/**
 * Carregamento da casa: a gota da marca enche de tinta e esvazia, em onda.
 * Ao abrir uma tela, cobre a página com o fundo desfocado, menos a navegação (vai para o
 * `body`, abaixo do z-index dela). Dentro de uma tela, use `local`.
 */
export function CarregandoGota({ texto, local }: CarregandoGotaProps) {
  const recorte = `gota-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const conteudo = (
    <div className={cx(styles.base, styles[local ?? 'pagina'])} role="status">
      <span className={styles.miolo}>
        <svg className={styles.gota} viewBox="0 0 24 32" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id={recorte}>
              <path d={GOTA} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${recorte})`}>
            <g className={styles.nivel}>
              {/* Onda com o dobro da largura: desliza um período inteiro e recomeça sem emenda. */}
              <path className={styles.tinta} d="M-24 3q6-3 12 0t12 0t12 0t12 0V40H-24z" />
            </g>
          </g>
          <path className={styles.contorno} d={GOTA} />
        </svg>
        <span className={styles.texto}>{texto}…</span>
      </span>
    </div>
  )
  return local ? conteudo : createPortal(conteudo, document.body)
}
