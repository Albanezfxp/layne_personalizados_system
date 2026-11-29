import { useId } from 'react'
import styles from './SeletorFluxo.module.css'

export type Fluxo = 'facil' | 'livre'

const OPCOES: Array<{ id: Fluxo; titulo: string; apoio: string }> = [
  { id: 'facil', titulo: 'Fácil', apoio: 'Estilos prontos, 3 passos' },
  { id: 'livre', titulo: 'Livre', apoio: 'Editor completo' },
]

interface SeletorFluxoProps {
  valor: Fluxo
  onChange: (fluxo: Fluxo) => void
  /** "Só a caneca" escolhida: o modo fácil não tem passos a seguir. */
  semPassos?: boolean
}

/** Chave no topo do painel: personalizar com estilos prontos (fácil) ou no editor completo (livre). */
export function SeletorFluxo({ valor, onChange, semPassos }: SeletorFluxoProps) {
  const nome = useId()
  return (
    <fieldset className={styles.seletor} data-tour="seletor-fluxo">
      <legend className="sr-only">Como você quer personalizar</legend>
      {OPCOES.map((opcao) => (
        <label key={opcao.id} className={styles.opcao}>
          <input
            type="radio"
            name={nome}
            className={styles.input}
            value={opcao.id}
            checked={valor === opcao.id}
            onChange={() => onChange(opcao.id)}
          />
          <span className={styles.titulo}>
            {opcao.id === 'facil' && (
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={styles.brilho}>
                <path d="M6 0.5l1.3 4.2L11.5 6 7.3 7.3 6 11.5 4.7 7.3 0.5 6l4.2-1.3z" fill="currentColor" />
              </svg>
            )}
            {opcao.titulo}
          </span>
          <span className={styles.apoio}>{opcao.id === 'facil' && semPassos ? 'Estilos prontos' : opcao.apoio}</span>
        </label>
      ))}
    </fieldset>
  )
}
