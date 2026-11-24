import { Outlet, ScrollRestoration } from 'react-router-dom'
import { NavAdmin } from '../../features/admin/components/NavAdmin'
import { useContadoresMenu } from '../../features/admin/useVisaoGeral'
import styles from './LayoutAdmin.module.css'

/*
 * Layout do painel: menu lateral recolhido + conteúdo.
 * Pendente: o painel exige login (CLAUDE.md). Quando o módulo de auth do
 * backend existir, esta rota passa a redirecionar para o login sem sessão.
 */
export default function LayoutAdmin() {
  const contadores = useContadoresMenu()

  return (
    <div className={styles.raiz}>
      <meta name="robots" content="noindex, nofollow" />
      <ScrollRestoration />
      <a className="pular-conteudo" href="#conteudo-painel">
        Pular para o conteúdo
      </a>
      <NavAdmin contadores={contadores} />
      <main id="conteudo-painel" className={styles.conteudo}>
        <Outlet />
      </main>
    </div>
  )
}
