import { useState } from 'react'
import { Outlet, ScrollRestoration } from 'react-router-dom'
import { DefinirAlertasContext } from '../../features/admin/AlertasContext'
import { BarraAdmin } from '../../features/admin/components/BarraAdmin'
import { NavAdmin } from '../../features/admin/components/NavAdmin'
import { useEventosPainel } from '../../features/admin/eventosPainel'
import { NovidadesFilaProvider } from '../../features/admin/NovidadesFilaProvider'
import type { Alerta } from '../../features/admin/tipos'
import { useContadoresMenu } from '../../features/admin/useVisaoGeral'
import { ValoresProvider } from '../../features/admin/ValoresProvider'
import { VendasProvider } from '../../features/admin/VendasProvider'
import styles from './LayoutAdmin.module.css'

/*
 * Layout do painel: menu lateral recolhido + barra da conta + conteúdo.
 * Pendente: o painel exige login (CLAUDE.md). Quando o módulo de auth do
 * backend existir, esta rota passa a redirecionar para o login sem sessão.
 */
export default function LayoutAdmin() {
  const contadores = useContadoresMenu()
  useEventosPainel()
  const [alertas, setAlertas] = useState<Alerta[]>([])

  return (
    <div className={styles.raiz}>
      <meta name="robots" content="noindex, nofollow" />
      <ScrollRestoration />
      <a className="pular-conteudo" href="#conteudo-painel">
        Pular para o conteúdo
      </a>
      <NovidadesFilaProvider>
        <NavAdmin contadores={contadores} />
        <VendasProvider>
          <ValoresProvider>
            <div className={styles.coluna}>
              <BarraAdmin alertas={alertas} />
              <main id="conteudo-painel" className={styles.conteudo}>
                <DefinirAlertasContext.Provider value={setAlertas}>
                  <Outlet />
                </DefinirAlertasContext.Provider>
              </main>
            </div>
          </ValoresProvider>
        </VendasProvider>
      </NovidadesFilaProvider>
    </div>
  )
}
