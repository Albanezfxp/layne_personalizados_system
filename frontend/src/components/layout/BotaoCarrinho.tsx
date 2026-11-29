import { Icone } from '../ui/Icone'
import { cx } from '../../utils/texto'
import styles from './BotaoCarrinho.module.css'

interface BotaoCarrinhoProps {
  quantidade: number
  onClick: () => void
  className?: string
}

export function BotaoCarrinho({ quantidade, onClick, className }: BotaoCarrinhoProps) {
  const rotulo = quantidade === 1 ? 'Carrinho, 1 item' : `Carrinho, ${quantidade} itens`
  return (
    <button type="button" className={cx(styles.botao, className)} onClick={onClick} aria-label={rotulo}>
      <Icone nome="sacola" tamanho={24} />
      {quantidade > 0 && (
        <span key={quantidade} className={styles.contador} aria-hidden="true">
          {quantidade > 99 ? '99+' : quantidade}
        </span>
      )}
    </button>
  )
}
