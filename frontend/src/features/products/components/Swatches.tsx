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
  /** Máximo de cores visíveis; as demais viram "+N" (a escolha completa fica na página do produto). */
  max?: number
  className?: string
}

/** As primeiras cores, garantindo que a selecionada esteja entre elas. */
function coresVisiveis(cores: CorProduto[], max: number | undefined, selecionada: string | undefined) {
  if (!max || cores.length <= max) return cores
  const visiveis = cores.slice(0, max - 1)
  const escolhida = cores.find((c) => c.id === selecionada)
  if (escolhida && !visiveis.includes(escolhida)) visiveis[visiveis.length - 1] = escolhida
  return visiveis
}

export function Swatches({ cores, rotulo, selecionada, onSelecionar, tamanho = 'medio', max, className }: SwatchesProps) {
  const nomeGrupo = useId()
  const classes = cx(styles.grupo, styles[tamanho], className)
  const visiveis = coresVisiveis(cores, max, selecionada)
  const restantes = cores.length - visiveis.length
  const mais =
    restantes > 0 ? (
      <span className={styles.mais}>
        <span aria-hidden="true">+{restantes}</span>
        <span className="sr-only">
          e mais {restantes} {restantes === 1 ? 'cor' : 'cores'} na página do produto
        </span>
      </span>
    ) : null

  if (!onSelecionar) {
    return (
      <ul className={classes} aria-label={rotulo}>
        {visiveis.map((cor) => (
          <li key={cor.id} className={styles.opcao} title={cor.nome}>
            <span className={cx(styles.ponto, cor.translucida && styles.translucida)} style={estiloCor(cor)} />
            <span className="sr-only">{cor.nome}</span>
          </li>
        ))}
        {mais && <li className={styles.opcaoMais}>{mais}</li>}
      </ul>
    )
  }

  return (
    <fieldset className={classes}>
      <legend className="sr-only">{rotulo}</legend>
      {visiveis.map((cor) => (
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
      {mais}
    </fieldset>
  )
}
