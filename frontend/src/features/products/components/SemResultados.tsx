import { cx } from '../../../utils/texto'
import { PecaEmBranco } from './PecaEmBranco'
import styles from './SemResultados.module.css'
import { Button } from '@/components/ui/Button'

interface SemResultadosProps {
  busca: string
  onLimpar: () => void
  /** Há categoria escolhida: oferece repetir a busca no catálogo inteiro. */
  onBuscarEmTodos?: () => void
  className?: string
}

export function SemResultados({ busca, onLimpar, onBuscarEmTodos, className }: SemResultadosProps) {
  const termo = busca.trim()
  return (
    <div className={cx(styles.vazio, className)}>
      <PecaEmBranco className={styles.peca} />
      <div className={styles.texto}>
        <p className={styles.titulo}>
          {termo ? `Nada encontrado para “${termo}”.` : 'Nenhum produto com esses filtros.'}
        </p>
        <p className={styles.dica}>Tente outra palavra, como “caneca” ou “copo”, ou limpe a busca e os filtros.</p>
        {termo && onBuscarEmTodos && (
          <Button tamanho="compacto" onClick={onBuscarEmTodos} className={styles.acao}>
            Buscar em todos os produtos
          </Button>
        )}
        <Button variante="contorno" tamanho="compacto" onClick={onLimpar} className={styles.acao}>
          Limpar busca e filtros
        </Button>
      </div>
    </div>
  )
}
