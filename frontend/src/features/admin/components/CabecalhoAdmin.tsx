import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import styles from './CabecalhoAdmin.module.css'
import { IconeAdmin } from './IconeAdmin'

interface CabecalhoAdminProps {
  titulo: string
  subtitulo: string
  /** Controles da página (ex.: seletor de período), entre a busca e o sino. */
  acoes?: ReactNode
  /** Quantidade de pendências; o sino leva para a âncora de pendências do painel. */
  notificacoes?: number
}

export function CabecalhoAdmin({ titulo, subtitulo, acoes, notificacoes }: CabecalhoAdminProps) {
  const navegar = useNavigate()
  const idBusca = useId()
  const [termo, setTermo] = useState('')

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valor = termo.trim()
    if (valor) navegar(`/admin/pedidos?busca=${encodeURIComponent(valor)}`)
  }

  return (
    <header className={styles.cabecalho}>
      <div className={styles.titulos}>
        <h1 className={styles.titulo}>{titulo}</h1>
        <p className={styles.subtitulo}>{subtitulo}</p>
      </div>

      <div className={styles.ferramentas}>
        <form className={styles.busca} role="search" onSubmit={buscar}>
          <label htmlFor={idBusca} className={styles.buscaRotulo}>
            Buscar pedido, cliente ou produto
          </label>
          <span className={styles.buscaIcone} aria-hidden="true">
            <IconeAdmin nome="busca" tamanho={18} />
          </span>
          <input
            id={idBusca}
            className={styles.buscaCampo}
            type="search"
            name="busca"
            placeholder="Buscar pedido, cliente ou produto"
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
            autoComplete="off"
          />
        </form>

        {acoes}

        {notificacoes !== undefined && (
          <Link
            to="/admin#precisa-de-atencao"
            className={styles.sino}
            aria-label={`Notificações, ${notificacoes} ${notificacoes === 1 ? 'nova' : 'novas'}`}
          >
            <IconeAdmin nome="sino" tamanho={20} />
            {notificacoes > 0 && <span className={styles.sinoPonto} aria-hidden="true" />}
          </Link>
        )}

        <div className={styles.perfil}>
          <span className={styles.avatar} aria-hidden="true">
            LA
          </span>
          <span className={styles.perfilTexto}>
            <span className={styles.perfilNome}>Equipe Layne</span>
            <span className={styles.perfilPapel}>Administradora</span>
          </span>
        </div>
      </div>
    </header>
  )
}
