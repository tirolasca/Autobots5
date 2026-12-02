import {
  BarChart3, Boxes, Building2, Car, FileBarChart, LayoutDashboard, Settings, ShoppingCart, Terminal, Truck, UserCog, Users, Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { Recurso } from '@/lib/permissions'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  recurso: Recurso
}
export interface NavGroup {
  label: string
  items: NavItem[]
}

export const NAV: NavGroup[] = [
  { label: 'Visão geral', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, recurso: 'dashboard' }] },
  {
    label: 'Cadastros',
    items: [
      { to: '/empresas', label: 'Empresas', icon: Building2, recurso: 'empresas' },
      { to: '/clientes', label: 'Clientes', icon: Users, recurso: 'clientes' },
      { to: '/funcionarios', label: 'Funcionários', icon: UserCog, recurso: 'funcionarios' },
      { to: '/fornecedores', label: 'Fornecedores', icon: Truck, recurso: 'fornecedores' },
      { to: '/veiculos', label: 'Veículos', icon: Car, recurso: 'veiculos' },
    ],
  },
  {
    label: 'Operação',
    items: [
      { to: '/mercadorias', label: 'Mercadorias', icon: Boxes, recurso: 'mercadorias' },
      { to: '/servicos', label: 'Serviços', icon: Wrench, recurso: 'servicos' },
      { to: '/vendas', label: 'Vendas', icon: ShoppingCart, recurso: 'vendas' },
    ],
  },
  { label: 'Análise', items: [{ to: '/relatorios', label: 'Relatórios', icon: FileBarChart, recurso: 'relatorios' }] },
  {
    label: 'Plataforma',
    items: [
      { to: '/api-explorer', label: 'API Explorer', icon: Terminal, recurso: 'apiExplorer' },
      { to: '/configuracoes', label: 'Configurações', icon: Settings, recurso: 'configuracoes' },
    ],
  },
]

export const ALL_NAV_ITEMS = NAV.flatMap((g) => g.items)
export { BarChart3 }
