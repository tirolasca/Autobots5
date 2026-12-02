import type { ReactNode } from 'react'
import { Button, Dialog } from '@/components/ui'

interface ShellProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  children: ReactNode
}

/** Dialog de formulário: o conteúdo (um <form>) é montado só enquanto aberto, então o estado é sempre limpo. */
export function FormShell({ open, onClose, title, description, size = 'md', children }: ShellProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={title} description={description} size={size}>
      {children}
    </Dialog>
  )
}

/** Rodapé fixo do formulário, dentro do <form> para o submit funcionar com Enter. */
export function FormActions({ onCancel, submitting, label = 'Salvar' }: { onCancel: () => void; submitting: boolean; label?: string }) {
  return (
    <div className="sticky -bottom-4 -mx-5 mt-6 flex justify-end gap-2 border-t border-border bg-elevated px-5 py-3">
      <Button variant="ghost" onClick={onCancel} disabled={submitting}>
        Cancelar
      </Button>
      <Button type="submit" variant="primary" loading={submitting}>
        {label}
      </Button>
    </div>
  )
}

export function FormSection({ title, children, description }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="mt-5 first:mt-0">
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">{title}</legend>
      {description && <p className="mb-2 text-[13px] text-fg-muted">{description}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}
