import { partesDoPreco } from '../../utils/formatarPreco'
import { cx } from '../../utils/texto'
import styles from './Preco.module.css'

/**
 * Preço com o acabamento da casa: o número cheio e o "R$" menor e mais leve.
 * Cor, família e tamanho vêm do contexto (quem usa decide); leitores de tela leem "R$ 39,90".
 */
export function Preco({ centavos, className }: { centavos: number; className?: string }) {
  const { moeda, valor } = partesDoPreco(centavos)
  return (
    <span className={cx(styles.preco, className)}>
      <span className={styles.moeda}>{moeda}&nbsp;</span>
      {valor}
    </span>
  )
}
