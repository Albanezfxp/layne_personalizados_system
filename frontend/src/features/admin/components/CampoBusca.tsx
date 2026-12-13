import { useId, type FormEvent } from 'react'
import styles from './CampoBusca.module.css'

interface CampoBuscaProps {
  /** Nome do campo (leitor de tela) e texto de apoio dentro dele. */
  rotulo: string
  valor: string
  onMudar: (valor: string) => void
  /** Envio com Enter; sem isso o envio é ignorado (a lista filtra enquanto se digita). */
  onEnviar?: (evento: FormEvent<HTMLFormElement>) => void
}

/** Campo de busca padrão das telas do painel: branco, sem borda, com sombra de controle. */
export function CampoBusca({ rotulo, valor, onMudar, onEnviar }: CampoBuscaProps) {
  const id = useId()
  return (
    <form
      className={styles.busca}
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onEnviar?.(e)
      }}
    >
      <label htmlFor={id} className={styles.rotulo}>
        {rotulo}
      </label>
      <svg className={styles.icone} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
      </svg>
      <input
        id={id}
        type="search"
        name="busca"
        className={styles.campo}
        placeholder={rotulo}
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
        autoComplete="off"
      />
    </form>
  )
}
