import type { Aviso } from '../../features/products/useCarrinhoDemo'
import { Icone } from './Icone'
import styles from './AvisoFlutuante.module.css'

/** Região sempre presente para leitores de tela anunciarem cada aviso. */
export function AvisoFlutuante({ aviso }: { aviso: Aviso | null }) {
  return (
    <div className={styles.regiao} role="status" aria-live="polite">
      {aviso && (
        <p key={aviso.id} className={styles.aviso}>
          <span className={styles.icone}>
            <Icone nome="check" tamanho={16} />
          </span>
          {aviso.texto}
        </p>
      )}
    </div>
  )
}
