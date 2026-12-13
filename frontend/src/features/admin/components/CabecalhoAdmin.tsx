import { useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { DefinirAlertasContext } from '../AlertasContext'
import type { Alerta } from '../tipos'
import styles from './CabecalhoAdmin.module.css'
import { BuscaComFiltros } from './BuscaComFiltros'
import { CampoBusca } from './CampoBusca'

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
  /** Tela que não tem o que buscar (ex.: Configurações): esconde o campo de busca. */
  semBusca?: boolean
}

export function CabecalhoAdmin({ titulo, subtitulo, acoes, alertas, busca, semBusca }: CabecalhoAdminProps) {
  const navegar = useNavigate()
  const [termo, setTermo] = useState('')
  const definirAlertas = useContext(DefinirAlertasContext)

  useEffect(() => {
    if (!alertas) return
    definirAlertas(alertas)
    return () => definirAlertas([])
  }, [alertas, definirAlertas])

  function buscar() {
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
        {busca && acoes ? (
          <BuscaComFiltros
            busca={
              <CampoBusca
                rotulo={rotuloBusca}
                valor={busca ? busca.valor : termo}
                onMudar={(valor) => (busca ? busca.onMudar(valor) : setTermo(valor))}
                onEnviar={buscar}
              />
            }
          >
            {acoes}
          </BuscaComFiltros>
        ) : (
          <>
            {!semBusca && (
              <CampoBusca
                rotulo={rotuloBusca}
                valor={busca ? busca.valor : termo}
                onMudar={(valor) => (busca ? busca.onMudar(valor) : setTermo(valor))}
                onEnviar={buscar}
              />
            )}
            {acoes}
          </>
        )}
      </div>
    </header>
  )
}
