import { useContext, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { NotificationBell, type Notification } from '../../../components/ui/NotificationBell'
import { formatarPreco } from '../../../utils/formatarPreco'
import { tempoDesde } from '../tempoDesde'
import type { Alerta } from '../tipos'
import { useValores } from '../ValoresContext'
import { VendasContext } from '../VendasContext'
import styles from './BarraAdmin.module.css'
import estilosValores from './ValoresOcultos.module.css'

interface BarraAdminProps {
  /** Pendências exibidas no sino, abaixo das vendas; cada uma navega para a rota do alerta. */
  alertas: Alerta[]
}

/** Sino e conta: fica no layout, igual em todas as telas do painel. Sair fica no menu lateral. */
export function BarraAdmin({ alertas }: BarraAdminProps) {
  const navegar = useNavigate()
  const { liberado, ocultar } = useValores()
  const [lidas, setLidas] = useState<ReadonlySet<string>>(new Set())
  const { vendas, lidas: vendasLidas, marcarComoLidas } = useContext(VendasContext)
  const itens = useMemo<Notification[]>(
    () => [
      ...vendas.map((v) => ({
        id: `venda:${v.id}`,
        message: `Nova venda ${v.numero}: ${v.cliente}, ${formatarPreco(v.valorCentavos)}`,
        timestamp: `Pagamento aprovado ${tempoDesde(v.pagoEm)}`,
        read: vendasLidas.has(v.id),
        href: `/admin/pedidos?pedido=${v.id}`,
      })),
      ...alertas.map((a) => ({
        id: a.id,
        message: `${a.titulo} (${a.quantidade})`,
        timestamp: a.apoio,
        read: lidas.has(a.id),
        href: a.href,
      })),
    ],
    [vendas, vendasLidas, alertas, lidas],
  )

  function marcarLidas(ids: string[]) {
    const idsVendas = ids.filter((id) => id.startsWith('venda:')).map((id) => id.slice('venda:'.length))
    if (idsVendas.length > 0) marcarComoLidas(idsVendas)
    setLidas((atual) => new Set([...atual, ...ids]))
  }

  return (
    <header className={styles.barra}>
      {liberado && (
        <Button
          id="ocultar-valores"
          variante="contorno"
          tamanho="compacto"
          className={estilosValores.ocultar}
          onClick={ocultar}
        >
          Ocultar valores
        </Button>
      )}

      <NotificationBell
        notifications={itens}
        onMarkAsRead={(id) => marcarLidas([id])}
        onMarkAllAsRead={() => marcarLidas(itens.map((i) => i.id))}
        onNavigate={(href) => navegar(href)}
      />

      <div className={styles.perfil}>
        <span className={styles.avatar} aria-hidden="true">
          LA
        </span>
        <span className={styles.perfilTexto}>
          <span className={styles.perfilNome}>Equipe Layne</span>
          <span className={styles.perfilPapel}>Administradora</span>
        </span>
      </div>
    </header>
  )
}
