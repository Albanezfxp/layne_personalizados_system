import { useEffect, useState } from 'react'
import { haQuanto } from '../formatar'

const DATA_EXATA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Há quanto tempo o pedido foi feito ("há 6 dias"), refeito a cada minuto; a data exata fica no `title`. */
export function TempoDoPedido({ iso }: { iso: string | undefined }) {
  const [, setMinuto] = useState(0)

  useEffect(() => {
    const relogio = setInterval(() => setMinuto((m) => m + 1), 60_000)
    return () => clearInterval(relogio)
  }, [])

  // Sem a data (API ainda na versão anterior), não há o que contar.
  if (!iso) return <>—</>
  return (
    <time dateTime={iso} title={`Pedido feito em ${DATA_EXATA.format(new Date(iso))}`}>
      {haQuanto(iso, true)}
    </time>
  )
}
