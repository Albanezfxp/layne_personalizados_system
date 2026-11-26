import { MarcasDeImpressao } from '../../../components/ui/MarcasDeImpressao'
import { cx } from '../../../utils/texto'
import { CORES } from '../mock/produtos'
import { ProdutoArte } from './ProdutoArte'
import styles from './PecaEmBranco.module.css'

/**
 * Caneca branca com a área de impressão vazia, marcada para corte:
 * a "peça que ainda não tem arte" dos estados vazios (sem resultados, página não encontrada).
 * Decorativa: o texto ao lado explica a situação.
 */
export function PecaEmBranco({ className }: { className?: string }) {
  return (
    <div className={cx(styles.peca, className)} aria-hidden="true">
      <div className={cx(styles.papel, 'papel-reticulado')}>
        <ProdutoArte tipo="caneca" cor={CORES.branco} mostrarArea className={styles.arte} />
      </div>
      <MarcasDeImpressao className={styles.marcas} />
    </div>
  )
}
