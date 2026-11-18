import { cx } from '../../../utils/texto'
import styles from './SemResultados.module.css'

interface SemResultadosProps {
  busca: string
  onLimpar: () => void
  className?: string
}

export function SemResultados({ busca, onLimpar, className }: SemResultadosProps) {
  const termo = busca.trim()
  return (
    <div className={cx(styles.vazio, className)}>
      <p className={styles.titulo}>
        {termo ? `Nada encontrado para “${termo}”.` : 'Nenhum produto com esses filtros.'}
      </p>
      <p className={styles.dica}>Tente outra palavra, como “caneca” ou “copo”, ou limpe a busca e os filtros.</p>
      <button type="button" className="btn btn-secundario btn-compacto" onClick={onLimpar}>
        Limpar busca e filtros
      </button>
    </div>
  )
}
