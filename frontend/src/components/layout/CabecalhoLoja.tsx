import { Link } from 'react-router-dom'
import { BotaoCarrinho } from './BotaoCarrinho'
import { Logo } from './Logo'
import styles from './CabecalhoLoja.module.css'

interface CabecalhoLojaProps {
  quantidadeCarrinho: number
  onAbrirCarrinho: () => void
}

/** Cabeçalho da loja: logo à esquerda, sacola à direita, fixo no topo ao rolar. */
export function CabecalhoLoja({ quantidadeCarrinho, onAbrirCarrinho }: CabecalhoLojaProps) {
  return (
    <header className={styles.cabecalho}>
      <div className={styles.interno}>
        <Link to="/catalogo" className={styles.marca} aria-label="Layne Personalizados, catálogo">
          <Logo className={styles.logo} />
        </Link>
        <BotaoCarrinho quantidade={quantidadeCarrinho} onClick={onAbrirCarrinho} />
      </div>
    </header>
  )
}
