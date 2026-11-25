import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotificationBell, type Notification } from '../../../components/ui/NotificationBell'
import { useAuth } from '../../auth/useAuth'
import type { Alerta } from '../tipos'
import styles from './CabecalhoAdmin.module.css'
import { IconeAdmin } from './IconeAdmin'

interface CabecalhoAdminProps {
  titulo: string
  subtitulo: string
  /** Controles da página (ex.: seletor de período), entre a busca e o sino. */
  acoes?: ReactNode
  /** Pendências exibidas no sino; cada uma navega para a rota do alerta. */
  alertas?: Alerta[]
}

export function CabecalhoAdmin({ titulo, subtitulo, acoes, alertas }: CabecalhoAdminProps) {
  const navegar = useNavigate()
  const { logout } = useAuth()
  const idBusca = useId()
  const [termo, setTermo] = useState('')
  const [lidas, setLidas] = useState<ReadonlySet<string>>(new Set())
  const itens = useMemo<Notification[]>(
    () =>
      (alertas ?? []).map((a) => ({
        id: a.id,
        message: `${a.titulo} (${a.quantidade})`,
        timestamp: a.apoio,
        read: lidas.has(a.id),
        href: a.href,
      })),
    [alertas, lidas],
  )

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valor = termo.trim()
    if (valor) navegar(`/admin/pedidos?busca=${encodeURIComponent(valor)}`)
  }

  async function sair() {
    try {
      await logout()
    } finally {
      navegar('/admin/login', { replace: true })
    }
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

        {alertas !== undefined && (
          <NotificationBell
            notifications={itens}
            onMarkAsRead={(id) => setLidas((atual) => new Set(atual).add(id))}
            onMarkAllAsRead={() => setLidas(new Set(itens.map((i) => i.id)))}
            onNavigate={(href) => navegar(href)}
          />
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

        <button type="button" className={styles.sair} onClick={sair}>
          Sair
        </button>
      </div>
    </header>
  )
}
