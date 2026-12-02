import * as RadixDialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Button } from './button'

type Size = 'sm' | 'md' | 'lg' | 'xl'
const widths: Record<Size, string> = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: Size
  /** 'drawer' abre um painel lateral à direita (ideal para detalhes). */
  variant?: 'modal' | 'drawer'
}

/** Modal/painel acessível (Radix Dialog: foco preso, Esc fecha, aria) com animação de entrada/saída. */
export function Dialog({ open, onOpenChange, title, description, children, footer, size = 'md', variant = 'modal' }: DialogProps) {
  const drawer = variant === 'drawer'
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <RadixDialog.Portal forceMount>
            <RadixDialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
              />
            </RadixDialog.Overlay>
            <div className={cn('pointer-events-none fixed inset-0 z-50 flex p-3 sm:p-6', drawer ? 'justify-end' : 'items-center justify-center')}>
              <RadixDialog.Content asChild forceMount aria-describedby={description ? undefined : undefined}>
                <motion.div
                  className={cn(
                    'pointer-events-auto flex max-h-full w-full flex-col overflow-hidden border border-border-strong bg-elevated shadow-lg',
                    drawer ? 'h-full max-w-xl rounded-xl' : cn('rounded-xl', widths[size]),
                  )}
                  initial={drawer ? { opacity: 0, x: 40 } : { opacity: 0, scale: 0.96, y: 8 }}
                  animate={drawer ? { opacity: 1, x: 0 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={drawer ? { opacity: 0, x: 40 } : { opacity: 0, scale: 0.97, y: 4 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                >
                  <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
                    <div className="min-w-0">
                      <RadixDialog.Title className="text-base font-semibold text-fg">{title}</RadixDialog.Title>
                      {description ? (
                        <RadixDialog.Description className="mt-0.5 text-[13px] text-fg-muted">{description}</RadixDialog.Description>
                      ) : (
                        <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
                      )}
                    </div>
                    <RadixDialog.Close asChild>
                      <Button variant="ghost" size="icon" aria-label="Fechar" className="-mr-2 -mt-1 size-8">
                        <X className="size-4" />
                      </Button>
                    </RadixDialog.Close>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
                  {footer && <div className="flex items-center justify-end gap-2 border-t border-border bg-surface/60 px-5 py-3">{footer}</div>}
                </motion.div>
              </RadixDialog.Content>
            </div>
          </RadixDialog.Portal>
        )}
      </AnimatePresence>
    </RadixDialog.Root>
  )
}

interface ConfirmProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel?: string
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel = 'Confirmar', danger, loading, onConfirm }: ConfirmProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-fg-muted">{description}</div>
    </Dialog>
  )
}
