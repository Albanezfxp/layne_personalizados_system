import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { Aviso } from '../../features/products/useCarrinhoDemo'
import { Alert, AlertTitle } from './Alert'
import styles from './AvisoFlutuante.module.css'

/**
 * Pilha de avisos no canto inferior direito (largura total, com margem, no celular).
 * Usa o Alert; cada aviso novo entra com animação e o anterior sai.
 */
export function AvisoFlutuante({ aviso }: { aviso: Aviso | null }) {
  const reduzir = useReducedMotion()

  return (
    <div className={styles.regiao}>
      <AnimatePresence mode="popLayout" initial={false}>
        {aviso && (
          <motion.div
            key={aviso.id}
            layout={!reduzir}
            className={styles.item}
            initial={reduzir ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduzir ? { opacity: 0 } : { opacity: 0, y: 12 }}
            transition={{ duration: reduzir ? 0 : 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <Alert
              tone={aviso.tom ?? 'success'}
              className={styles.alerta}
              action={
                aviso.acao && (
                  <button type="button" className={styles.acao} onClick={aviso.acao.executar}>
                    {aviso.acao.rotulo}
                  </button>
                )
              }
            >
              <AlertTitle>{aviso.texto}</AlertTitle>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
