import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AppShell } from '@/components/layout/app-shell'
import { Skeleton } from '@/components/ui'
import { RequireAuth, RequirePermission } from '@/features/auth/guards'
import LoginPage from '@/features/auth/LoginPage'
import NotFoundPage from '@/features/errors/NotFoundPage'

// Code splitting por rota: cada módulo é baixado só quando acessado.
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const EmpresasPage = lazy(() => import('@/features/resources/pages/EmpresasPage'))
const ClientesPage = lazy(() => import('@/features/resources/pages/ClientesPage'))
const FuncionariosPage = lazy(() => import('@/features/resources/pages/FuncionariosPage'))
const FornecedoresPage = lazy(() => import('@/features/resources/pages/FornecedoresPage'))
const VeiculosPage = lazy(() => import('@/features/resources/pages/VeiculosPage'))
const MercadoriasPage = lazy(() => import('@/features/resources/pages/MercadoriasPage'))
const ServicosPage = lazy(() => import('@/features/resources/pages/ServicosPage'))
const VendasPage = lazy(() => import('@/features/resources/pages/VendasPage'))
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'))
const ApiExplorerPage = lazy(() => import('@/features/api-explorer/ApiExplorerPage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy>
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="empresas" element={<RequirePermission recurso="empresas"><EmpresasPage /></RequirePermission>} />
            <Route path="clientes" element={<RequirePermission recurso="clientes"><ClientesPage /></RequirePermission>} />
            <Route path="funcionarios" element={<RequirePermission recurso="funcionarios"><FuncionariosPage /></RequirePermission>} />
            <Route path="fornecedores" element={<RequirePermission recurso="fornecedores"><FornecedoresPage /></RequirePermission>} />
            <Route path="veiculos" element={<RequirePermission recurso="veiculos"><VeiculosPage /></RequirePermission>} />
            <Route path="mercadorias" element={<RequirePermission recurso="mercadorias"><MercadoriasPage /></RequirePermission>} />
            <Route path="servicos" element={<RequirePermission recurso="servicos"><ServicosPage /></RequirePermission>} />
            <Route path="vendas" element={<RequirePermission recurso="vendas"><VendasPage /></RequirePermission>} />
            <Route path="relatorios" element={<RequirePermission recurso="relatorios"><ReportsPage /></RequirePermission>} />
            <Route path="api-explorer" element={<ApiExplorerPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
