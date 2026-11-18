import { Icone } from '../ui/Icone'
import { cx } from '../../utils/texto'
import { Logo } from './Logo'
import styles from './RodapeLoja.module.css'

export function RodapeLoja({ className }: { className?: string }) {
  return (
    <footer className={cx(styles.rodape, className)}>
      <div className={styles.interno}>
        <Logo variante="completa" className={styles.logo} />
        <p className={styles.suporte}>
          <Icone nome="mensagem" tamanho={20} className={styles.icone} />
          Dúvidas? Fale com a gente pelo WhatsApp.
        </p>
        <p className={styles.legal}>© 2026 Layne Personalizados</p>
      </div>
    </footer>
  )
}
