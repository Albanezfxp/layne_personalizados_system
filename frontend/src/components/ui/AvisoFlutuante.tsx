import type { Aviso } from '../../features/products/useCarrinhoDemo'
import { Icone } from './Icone'
import styles from './AvisoFlutuante.module.css'

/** Região sempre presente para leitores de tela anunciarem cada aviso. */
export function AvisoFlutuante({ aviso }: { aviso: Aviso | null }) {
  return (
    <div className={styles.regiao} role="status" aria-live="polite">
      {aviso && (
        <div key={aviso.id} className={styles.aviso}>
          <span className={styles.selo} aria-hidden="true">
            <Icone nome="check" tamanho={16} />
          </span>
          <p className={styles.titulo}>{aviso.texto}</p>
          {aviso.acao && (
            <button type="button" className={styles.acao} onClick={aviso.acao.executar}>
              {aviso.acao.rotulo}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
