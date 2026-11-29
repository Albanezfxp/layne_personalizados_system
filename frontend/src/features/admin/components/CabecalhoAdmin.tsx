import { useContext, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DefinirAlertasContext } from '../AlertasContext'
import type { Alerta } from '../tipos'
import styles from './CabecalhoAdmin.module.css'
import { IconeAdmin } from './IconeAdmin'

interface CabecalhoAdminProps {
  titulo: string
  subtitulo: string
  /** Controles da página (ex.: seletor de período), depois da busca. */
  acoes?: ReactNode
  /** Pendências desta tela para o sino da barra do painel. Passe uma referência estável. */
  alertas?: Alerta[]
  /**
   * A tela filtra a própria lista pela busca: o campo fica controlado e filtra enquanto se digita.
   * Sem isso, a busca leva para a tela de Pedidos ao enviar.
   */
  busca?: { valor: string; rotulo: string; onMudar: (valor: string) => void }
}

export function CabecalhoAdmin({ titulo, subtitulo, acoes, alertas, busca }: CabecalhoAdminProps) {
  const navegar = useNavigate()
  const idBusca = useId()
  const [termo, setTermo] = useState('')
  const definirAlertas = useContext(DefinirAlertasContext)

  useEffect(() => {
    if (!alertas) return
    definirAlertas(alertas)
    return () => definirAlertas([])
  }, [alertas, definirAlertas])

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (busca) return
    const valor = termo.trim()
    if (valor) navegar(`/admin/pedidos?busca=${encodeURIComponent(valor)}`)
  }

  const rotuloBusca = busca?.rotulo ?? 'Buscar pedido, cliente ou produto'

  return (
    <header className={styles.cabecalho}>
      <div className={styles.titulos}>
        <h1 className={styles.titulo}>{titulo}</h1>
        <p className={styles.subtitulo}>{subtitulo}</p>
      </div>

      <div className={styles.ferramentas}>
        <form className={styles.busca} role="search" onSubmit={buscar}>
          <label htmlFor={idBusca} className={styles.buscaRotulo}>
            {rotuloBusca}
          </label>
          <span className={styles.buscaIcone} aria-hidden="true">
            <IconeAdmin nome="busca" tamanho={18} />
          </span>
          <input
            id={idBusca}
            className={busca ? `${styles.buscaCampo} ${styles.semRealce}` : styles.buscaCampo}
            type="search"
            name="busca"
            placeholder={rotuloBusca}
            value={busca ? busca.valor : termo}
            onChange={(e) => (busca ? busca.onMudar(e.target.value) : setTermo(e.target.value))}
            autoComplete="off"
          />
        </form>

        {acoes}
      </div>
    </header>
  )
}
