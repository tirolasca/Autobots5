import { AnimatePresence, motion } from 'motion/react'
import { ArrowUp, ChevronsLeft, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router'
import {
  Button, Dropdown, DropdownContent, DropdownItem, DropdownLabel, DropdownSeparator, DropdownTrigger, Kbd, Tooltip,
} from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { cn } from '@/lib/cn'
import { initials } from '@/lib/format'
import { can, ROTULO_PERFIL } from '@/lib/permissions'
import { readStorage, writeStorage } from '@/lib/storage'
import { ApiStatusBadge } from './api-status'
import { CommandPalette } from './command-palette'
import { useCommandPalette } from './use-command-palette'
import { Logo } from './logo'
import { ALL_NAV_ITEMS, NAV } from './nav'
import { useTheme } from './theme'

const EXPANDED = 256
const COLLAPSED = 72

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { user } = useAuth()
  return (
    <nav aria-label="Principal" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV.map((group) => {
        const items = group.items.filter((item) => can(user, item.recurso, 'ver'))
        if (!items.length) return null
        return (
          <div key={group.label}>
            {!collapsed && <p className="mb-1.5 px-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{group.label}</p>}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const link = (
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-[13.5px] font-medium transition-colors',
                        collapsed && 'justify-center px-0',
                        isActive ? 'bg-gradient-to-r from-primary-soft to-transparent text-fg' : 'text-fg-muted hover:translate-x-0.5 hover:bg-surface-2 hover:text-fg',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <motion.span layoutId="nav-active" className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />}
                        <item.icon className={cn('size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110', isActive ? 'text-primary' : 'text-fg-subtle group-hover:text-fg-muted')} aria-hidden />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {collapsed && <span className="sr-only">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                )
                return (
                  <li key={item.to}>
                    {collapsed ? (
                      <Tooltip content={item.label} side="right">
                        {link}
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}

function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  if (!user) return null
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-lg border border-transparent p-1 pr-2.5 text-left transition-colors hover:border-border hover:bg-surface-2" aria-label="Menu do usuário">
          <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-xs font-semibold text-white">{initials(user.nome)}</span>
          <span className="hidden min-w-0 sm:block">
            <span className="block max-w-36 truncate text-[13px] font-medium leading-tight text-fg">{user.nome}</span>
            <span className="block text-[11px] leading-tight text-fg-subtle">{user.perfis.map((p) => ROTULO_PERFIL[p]).join(', ')}</span>
          </span>
        </button>
      </DropdownTrigger>
      <DropdownContent>
        <DropdownLabel>
          {user.nomeUsuario}
        </DropdownLabel>
        <DropdownItem onSelect={() => navigate('/configuracoes')}>Configurações</DropdownItem>
        <DropdownSeparator />
        <DropdownItem danger icon={<LogOut className="size-4" />} onSelect={logout}>
          Sair
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  )
}

export function AppShell() {
  const outlet = useOutlet()
  const location = useLocation()
  const { theme, toggle } = useTheme()
  const [collapsed, setCollapsed] = useState(() => readStorage('local', 'autobots.sidebar') === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const palette = useCommandPalette()
  const [showTop, setShowTop] = useState(false)

  useEffect(() => {
    writeStorage('local', 'autobots.sidebar', collapsed ? 'collapsed' : 'expanded')
  }, [collapsed])
  useEffect(() => {
    // fecha o drawer ao navegar e leva o foco/scroll ao topo
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileOpen(false)
    document.getElementById('conteudo')?.scrollTo({ top: 0 })
  }, [location.pathname])

  const current = ALL_NAV_ITEMS.find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)))

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-fg">
        Ir para o conteúdo
      </a>

      {/* Sidebar desktop */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? COLLAPSED : EXPANDED }}
        transition={{ type: 'spring', stiffness: 380, damping: 36 }}
        className="relative hidden shrink-0 flex-col border-r border-border bg-surface lg:flex"
      >
        <div className={cn('flex h-14 items-center border-b border-border px-4', collapsed && 'justify-center px-0')}>
          <Logo collapsed={collapsed} />
        </div>
        <SidebarNav collapsed={collapsed} />
        <div className="border-t border-border p-3">
          <Button variant="ghost" size={collapsed ? 'icon' : 'sm'} className={cn(!collapsed && 'w-full justify-start')} onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'} aria-pressed={collapsed}>
            <ChevronsLeft className={cn('size-4 transition-transform', collapsed && 'rotate-180')} />
            {!collapsed && 'Recolher'}
          </Button>
        </div>
      </motion.aside>

      {/* Sidebar mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-[var(--overlay)] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-surface shadow-lg lg:hidden"
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ type: 'spring', stiffness: 400, damping: 38 }}
            >
              <div className="flex h-14 items-center justify-between border-b border-border px-4">
                <Logo />
                <Button variant="ghost" size="icon" aria-label="Fechar menu" onClick={() => setMobileOpen(false)}>
                  <X className="size-4" />
                </Button>
              </div>
              <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen(true)}>
              <Menu className="size-5" />
            </Button>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-fg">{current?.label ?? 'Autobots'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => palette.setOpen(true)}
              aria-label="Abrir busca rápida (Ctrl+K)"
              className="hidden h-9 items-center gap-2 rounded-md border border-border bg-surface-2/60 pl-3 pr-2 text-[13px] text-fg-subtle transition-colors hover:border-border-strong hover:text-fg md:flex"
            >
              <Search className="size-3.5" aria-hidden />
              <span className="pr-6">Buscar…</span>
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </button>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir busca rápida" onClick={() => palette.setOpen(true)}>
              <Search className="size-[18px]" />
            </Button>
            <ApiStatusBadge />
            <Tooltip content={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}>
              <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}>
                {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
              </Button>
            </Tooltip>
            <UserMenu />
          </div>
        </header>

        <main id="conteudo" tabIndex={-1} onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 400)} className="bg-aurora relative min-h-0 flex-1 overflow-y-auto outline-none">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8"
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
          <AnimatePresence>
            {showTop && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, y: 12 }}
                onClick={() => document.getElementById('conteudo')?.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="Voltar ao topo"
                className="fixed bottom-5 right-5 z-30 grid size-10 place-items-center rounded-full border border-border-strong bg-elevated text-fg-muted shadow-md transition-colors hover:text-primary"
              >
                <ArrowUp className="size-4" />
              </motion.button>
            )}
          </AnimatePresence>
        </main>
      </div>
      <CommandPalette open={palette.open} onOpenChange={palette.setOpen} />
    </div>
  )
}
