import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { CarregandoGota } from '../../components/ui/CarregandoGota'
import { useAuth } from './useAuth'

/**
 * Exige sessão. Com `sessaoProvavel`, monta o painel antes da resposta do `/auth/me`, para os
 * dados serem pedidos em paralelo; sem sessão válida o backend responde 401 e cai no login.
 */
export function RotaProtegida({ children }: { children: ReactNode }) {
  const { usuario, carregando, sessaoProvavel } = useAuth()
  const local = useLocation()

  if (carregando && !sessaoProvavel) {
    return <CarregandoGota texto="Carregando" />
  }
  if (!carregando && !usuario) {
    return <Navigate to="/admin/login" replace state={{ de: local.pathname + local.search + local.hash }} />
  }
  return <>{children}</>
}

/** Rota pública de login: quem já está logado vai direto para o painel. */
export function RotaSoVisitante({ children }: { children: ReactNode }) {
  const { usuario, carregando } = useAuth()
  const local = useLocation()
  if (carregando) return <CarregandoGota texto="Carregando" />
  if (usuario) {
    const de = (local.state as { de?: string } | null)?.de
    return <Navigate to={de?.startsWith('/admin') ? de : '/admin'} replace />
  }
  return <>{children}</>
}
