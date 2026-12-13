import { Children, type CSSProperties, type ReactNode } from 'react'
import styles from './BuscaComFiltros.module.css'

/**
 * No computador não muda nada: busca e filtros seguem lado a lado. No celular os filtros viram
 * ícones dentro do próprio campo de busca.
 */
export function BuscaComFiltros({ busca, children }: { busca: ReactNode; children: ReactNode }) {
  const quantos = Children.toArray(children).length
  return (
    <div className={styles.grupo} style={{ '--filtros': quantos } as CSSProperties}>
      {busca}
      <div className={styles.filtros}>{children}</div>
    </div>
  )
}
