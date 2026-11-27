import { linkWhatsapp, WHATSAPP_SUPORTE_FORMATADO } from '../../lib/whatsapp'
import { Icone } from '../ui/Icone'
import { cx } from '../../utils/texto'
import { Logo } from './Logo'
import styles from './RodapeLoja.module.css'

/** Rodapé da loja: a logo completa, o essencial do pedido em colunas e a regra de que o pedido é só pelo site. */
export function RodapeLoja({ className }: { className?: string }) {
  return (
    <footer className={cx(styles.rodape, className)}>
      <div className={styles.interno}>
        <Logo variante="completa" className={styles.logo} />
        <dl className={styles.colunas}>
          <div className={styles.coluna}>
            <dt className={styles.rotulo}>Atendimento</dt>
            <dd className={styles.valor}>
              <Icone nome="mensagem" tamanho={18} className={styles.icone} />
              <span>
                Dúvidas?{' '}
                <a className={styles.whats} href={linkWhatsapp()} target="_blank" rel="noopener noreferrer">
                  WhatsApp {WHATSAPP_SUPORTE_FORMATADO}
                </a>
              </span>
            </dd>
          </div>
          <div className={styles.coluna}>
            <dt className={styles.rotulo}>Pagamento</dt>
            <dd className={styles.valor}>Pix ou cartão, aqui no site</dd>
          </div>
          <div className={styles.coluna}>
            <dt className={styles.rotulo}>Entrega</dt>
            <dd className={styles.valor}>Envio ou retirada</dd>
          </div>
        </dl>
        <div className={styles.base}>
          <p>© 2026 Layne Personalizados</p>
          <p>Pedidos são feitos só pelo site; o WhatsApp é para dúvidas.</p>
        </div>
      </div>
    </footer>
  )
}
