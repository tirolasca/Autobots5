import * as RadixDialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { CornerDownLeft, Moon, Search, Sun } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '@/features/auth/auth'
import { cn } from '@/lib/cn'
import { can } from '@/lib/permissions'
import { Kbd } from '@/components/ui/kbd'
import { NAV } from './nav'
import { useTheme } from './theme'

interface Command {
  id: string
  label: string
  group: string
  icon: ComponentType<{ className?: string }>
  run: () => void
}

/** Paleta de comandos: navegação rápida entre telas e troca de tema, só com o teclado. */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { theme, toggle } = useTheme()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const commands = useMemo<Command[]>(() => {
    const nav = NAV.flatMap((g) =>
      g.items
        .filter((i) => can(user, i.recurso, 'ver'))
        .map<Command>((i) => ({ id: i.to, label: i.label, group: g.label, icon: i.icon, run: () => navigate(i.to) })),
    )
    const themeCmd: Command = {
      id: 'tema',
      label: theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro',
      group: 'Preferências',
      icon: theme === 'dark' ? Sun : Moon,
      run: toggle,
    }
    return [...nav, themeCmd]
  }, [user, navigate, theme, toggle])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? commands.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)) : commands
  }, [commands, query])

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) {
      setQuery('')
      setActive(0)
    }
  }
  function execute(cmd?: Command) {
    if (!cmd) return
    close(false)
    cmd.run()
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (results.length ? (a + 1) % results.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (results.length ? (a - 1 + results.length) % results.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      execute(results[active])
    }
  }
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  return (
    <RadixDialog.Root open={open} onOpenChange={close}>
      <AnimatePresence>
        {open && (
          <RadixDialog.Portal forceMount>
            <RadixDialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[70] bg-[var(--overlay)] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
            </RadixDialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[14vh]">
              <RadixDialog.Content asChild forceMount onKeyDown={onKeyDown}>
                <motion.div
                  className="pointer-events-auto w-full max-w-xl overflow-hidden rounded-xl border border-border-strong bg-elevated shadow-lg"
                  initial={{ opacity: 0, scale: 0.97, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: -4 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                >
                  <RadixDialog.Title className="sr-only">Paleta de comandos</RadixDialog.Title>
                  <RadixDialog.Description className="sr-only">Digite para buscar uma tela ou ação. Use as setas e Enter.</RadixDialog.Description>
                  <div className="flex items-center gap-3 border-b border-border px-4">
                    <Search className="size-4 shrink-0 text-fg-subtle" aria-hidden />
                    <input
                      autoFocus
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value)
                        setActive(0)
                      }}
                      placeholder="Ir para… (ex.: vendas, clientes)"
                      aria-label="Buscar comando"
                      className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
                    />
                    <Kbd>Esc</Kbd>
                  </div>
                  <ul ref={listRef} role="listbox" aria-label="Resultados" className="max-h-80 overflow-y-auto p-2">
                    {results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-fg-muted">Nada encontrado para “{query}”.</li>}
                    {results.map((cmd, i) => {
                      const showGroup = i === 0 || results[i - 1]?.group !== cmd.group
                      const isActive = i === active
                      return (
                        <li key={cmd.id} role="presentation">
                          {showGroup && <p className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{cmd.group}</p>}
                          <button
                            role="option"
                            aria-selected={isActive}
                            data-active={isActive}
                            onMouseMove={() => setActive(i)}
                            onClick={() => execute(cmd)}
                            className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors', isActive ? 'bg-primary-soft text-fg' : 'text-fg-muted')}
                          >
                            <cmd.icon className={cn('size-4 shrink-0', isActive ? 'text-primary' : 'text-fg-subtle')} />
                            <span className="flex-1 truncate">{cmd.label}</span>
                            {isActive && <CornerDownLeft className="size-3.5 text-fg-subtle" aria-hidden />}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <div className="flex items-center justify-between gap-3 border-t border-border bg-surface/60 px-4 py-2 text-[11.5px] text-fg-subtle">
                    <span className="flex items-center gap-1.5">
                      <Kbd>↑</Kbd>
                      <Kbd>↓</Kbd> navegar
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Kbd>↵</Kbd> abrir
                    </span>
                  </div>
                </motion.div>
              </RadixDialog.Content>
            </div>
          </RadixDialog.Portal>
        )}
      </AnimatePresence>
    </RadixDialog.Root>
  )
}
