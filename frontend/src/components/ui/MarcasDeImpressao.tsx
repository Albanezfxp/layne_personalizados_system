import { cx } from '../../utils/texto'
import styles from './MarcasDeImpressao.module.css'

/*
 * Marcas de corte de gráfica, desenhadas fora da área de corte: dois filetes por canto,
 * alinhados às bordas. O pai precisa de `position: relative` e não pode cortar o que sai dele.
 * É decoração: fica fora da árvore de acessibilidade.
 */

interface MarcasDeImpressaoProps {
  className?: string
}

export function MarcasDeImpressao({ className }: MarcasDeImpressaoProps) {
  return (
    <span className={cx(styles.marcas, className)} aria-hidden="true">
      <span className={styles.canto} data-canto="se" />
      <span className={styles.canto} data-canto="sd" />
      <span className={styles.canto} data-canto="ie" />
      <span className={styles.canto} data-canto="id" />
    </span>
  )
}
