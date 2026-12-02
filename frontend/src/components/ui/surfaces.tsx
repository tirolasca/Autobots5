import { Inbox, TriangleAlert } from 'lucide-react'
import type { HTMLAttributes, PointerEvent, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** `interactive` adiciona elevação no hover e um brilho que acompanha o cursor. */
export function Card({ className, interactive, onPointerMove, ...rest }: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  function handleMove(e: PointerEvent<HTMLDivElement>) {
    if (interactive) {
      const rect = e.currentTarget.getBoundingClientRect()
      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`)
      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`)
    }
    onPointerMove?.(e)
  }
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-surface shadow-sm',
        interactive && 'spotlight transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md',
        className,
      )}
      onPointerMove={handleMove}
      {...rest}
    />
  )
}

export function CardHeader({ title, description, actions, className }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-border px-5 py-4', className)}>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {description && <p className="mt-0.5 text-[13px] text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger'
const tones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-fg-muted border-border',
  primary: 'bg-primary-soft text-primary border-primary/25',
  accent: 'bg-accent-soft text-accent border-accent/25',
  success: 'bg-success-soft text-success border-success/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  danger: 'bg-danger-soft text-danger border-danger/25',
}
export function Badge({ tone = 'neutral', className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium leading-5', tones[tone], className)}
      {...rest}
    />
  )
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('relative overflow-hidden rounded-md bg-surface-2', className)}>
      <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-fg/[0.06] to-transparent [animation:shimmer_1.6s_infinite]" />
    </div>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <span role="status" aria-label="Carregando" className={cn('inline-block size-4 animate-spin rounded-full border-2 border-border-strong border-t-primary', className)} />
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex animate-fade-up flex-col items-center justify-center gap-3 px-6 py-14 text-center', className)}>
      <div className="grid size-12 animate-float-slow place-items-center rounded-xl border border-border bg-gradient-to-b from-surface-2 to-surface text-fg-subtle shadow-sm">
        {icon ?? <Inbox className="size-5" aria-hidden />}
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-fg">{title}</p>
        {description && <p className="max-w-sm text-[13px] text-fg-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex animate-fade-up flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-xl border border-danger/30 bg-danger-soft text-danger">
        <TriangleAlert className="size-5" aria-hidden />
      </div>
      <p className="max-w-md text-sm text-fg-muted">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="rounded-md border border-border-strong px-3 py-1.5 text-sm text-fg transition-colors hover:bg-surface-2 active:scale-[0.98]">
          Tentar novamente
        </button>
      )}
    </div>
  )
}
