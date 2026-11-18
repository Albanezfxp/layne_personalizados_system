import { useId } from 'react'
import type { CorProduto } from '../../../types/produto'
import { cx } from '../../../utils/texto'
import { estiloCor } from '../estiloCor'
import styles from './Swatches.module.css'

interface SwatchesProps {
  cores: CorProduto[]
  /** Nome acessível do grupo, ex.: "Cor de Caneca de porcelana 325 ml". */
  rotulo: string
  selecionada?: string
  /** Com callback, vira um grupo de rádio (troca a cor do produto no card). */
  onSelecionar?: (cor: CorProduto) => void
  tamanho?: 'medio' | 'pequeno'
  className?: string
}

export function Swatches({ cores, rotulo, selecionada, onSelecionar, tamanho = 'medio', className }: SwatchesProps) {
  const nomeGrupo = useId()
  const classes = cx(styles.grupo, styles[tamanho], className)

  if (!onSelecionar) {
    return (
      <ul className={classes} aria-label={rotulo}>
        {cores.map((cor) => (
          <li key={cor.id} className={styles.opcao} title={cor.nome}>
            <span className={cx(styles.ponto, cor.translucida && styles.translucida)} style={estiloCor(cor)} />
            <span className="sr-only">{cor.nome}</span>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <fieldset className={classes}>
      <legend className="sr-only">{rotulo}</legend>
      {cores.map((cor) => (
        <label key={cor.id} className={styles.opcao} title={cor.nome}>
          <input
            type="radio"
            className={styles.input}
            name={nomeGrupo}
            value={cor.id}
            checked={selecionada === cor.id}
            onChange={() => onSelecionar(cor)}
          />
          <span
            className={cx(styles.ponto, cor.translucida && styles.translucida)}
            style={estiloCor(cor)}
            aria-hidden="true"
          />
          <span className="sr-only">{cor.nome}</span>
        </label>
      ))}
    </fieldset>
  )
}
