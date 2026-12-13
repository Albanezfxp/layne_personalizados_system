import { useConfiguracoesPublicas, useWhatsappSuporte } from '../../features/configuracoes/configuracoesPublicas'
import { Icone } from '../ui/Icone'
import { cx } from '../../utils/texto'
import { Logo } from './Logo'
import styles from './RodapeLoja.module.css'

/** Rodapé da loja: a logo completa, o essencial do pedido em colunas e a regra de que o pedido é só pelo site. */
export function RodapeLoja({ className }: { className?: string }) {
  const loja = useConfiguracoesPublicas()
  const whatsapp = useWhatsappSuporte()
  const entrega =
    loja.allowPickup && loja.allowDelivery ? 'Envio ou retirada' : loja.allowPickup ? 'Só retirada na loja' : 'Só envio para o seu endereço'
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
                <a className={styles.whats} href={whatsapp.link()} target="_blank" rel="noopener noreferrer">
                  WhatsApp {whatsapp.formatado}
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
            <dd className={styles.valor}>
              <span>
                {entrega}
                {loja.allowPickup && loja.pickupHours && <small className={styles.horario}>Retirada: {loja.pickupHours}</small>}
              </span>
            </dd>
          </div>
        </dl>
        <div className={styles.base}>
          <p>© 2026 {loja.storeName}</p>
          <p>{loja.footerPhrase}</p>
        </div>
      </div>
    </footer>
  )
}
