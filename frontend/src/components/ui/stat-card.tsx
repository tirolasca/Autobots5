import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { AnimatedNumber } from './motion'
import { Card, Skeleton } from './surfaces'

type Tone = 'primary' | 'accent' | 'success' | 'warning' | 'danger'
const glowClass: Record<Tone, string> = {
  primary: 'from-primary/20',
  accent: 'from-accent/20',
  success: 'from-success/20',
  warning: 'from-warning/20',
  danger: 'from-danger/20',
}
const toneClass: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
}

export function StatCard({ label, value, format, icon: Icon, tone = 'primary', hint, loading }: { label: string; value: number; format?: (n: number) => string; icon: LucideIcon; tone?: Tone; hint?: string; loading?: boolean }) {
  return (
    <Card interactive className="group relative overflow-hidden p-4">
      <div aria-hidden className={cn('pointer-events-none absolute -right-8 -top-8 size-28 rounded-full bg-gradient-to-br to-transparent opacity-60 blur-2xl transition-opacity duration-300 group-hover:opacity-100', glowClass[tone])} />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-fg-muted">{label}</p>
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-md transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6', toneClass[tone])}>
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <div className="relative mt-3">
        {loading ? <Skeleton className="h-8 w-24" /> : <AnimatedNumber value={value} format={format} className="tabular text-2xl font-semibold tracking-tight text-fg" />}
      </div>
      {hint && <p className="relative mt-1 text-xs text-fg-subtle">{hint}</p>}
    </Card>
  )
}
