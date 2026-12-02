import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { can, type Acao, type Recurso } from '@/lib/permissions'
import { useAuth } from './auth'
import ForbiddenPage from '@/features/errors/ForbiddenPage'

/** Rotas privadas: sem sessão válida volta ao login (guardando a rota de origem). */
export function RequireAuth() {
  const { user } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

/** Bloqueia a tela quando o perfil não tem acesso (o backend também recusa com 403). */
export function RequirePermission({ recurso, acao = 'ver', children }: { recurso: Recurso; acao?: Acao; children: ReactNode }) {
  const { user } = useAuth()
  if (!can(user, recurso, acao)) return <ForbiddenPage />
  return <>{children}</>
}
