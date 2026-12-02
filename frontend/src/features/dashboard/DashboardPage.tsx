import { useAuth } from '@/features/auth/auth'
import { can, hasRole } from '@/lib/permissions'
import AdminDashboard from './AdminDashboard'
import RestrictedDashboard from './RestrictedDashboard'

/** ADMINISTRADOR/GERENTE: resumo agregado de /relatorio/resumo. Demais perfis: visão restrita. */
export default function DashboardPage() {
  const { user } = useAuth()
  return can(user, 'relatorios') ? <AdminDashboard canPickEmpresa={hasRole(user, 'ADMINISTRADOR')} /> : <RestrictedDashboard />
}
