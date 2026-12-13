import { useEffect, useId, useRef, type ReactNode } from 'react'
import styles from './frete.module.css'

interface DialogoProps {
  aberto: boolean
  titulo: string
  /** Frase curta embaixo do título. */
  apoio?: string
  onFechar: () => void
  children: ReactNode
}

/**
 * Janela de diálogo nativa (<dialog>): o navegador prende o foco dentro dela, fecha com Esc e
 * devolve o foco ao botão que a abriu. Clicar no fundo escuro também fecha.
 */
export function Dialogo({ aberto, titulo, apoio, onFechar, children }: DialogoProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const idTitulo = useId()

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (aberto && !d.open) d.showModal()
    if (!aberto && d.open) d.close()
  }, [aberto])

  return (
    <dialog
      ref={ref}
      className={styles.dialogo}
      aria-labelledby={idTitulo}
      onClose={onFechar}
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar()
      }}
    >
      {aberto && (
        <div className={styles.dialogoCorpo}>
          <h2 id={idTitulo} className={styles.dialogoTitulo}>
            {titulo}
          </h2>
          {apoio && <p className={styles.dialogoApoio}>{apoio}</p>}
          {children}
        </div>
      )}
    </dialog>
  )
}
