import { cn } from '@/lib/cn'
import { useApiHealth } from '@/features/system/useApiHealth'
import { Tooltip } from '@/components/ui'

const copy = {
  up: { label: 'API online', dot: 'bg-success', text: 'text-success' },
  down: { label: 'API indisponível', dot: 'bg-danger', text: 'text-danger' },
  checking: { label: 'Verificando API', dot: 'bg-warning', text: 'text-warning' },
} as const

export function ApiStatusBadge({ compact }: { compact?: boolean }) {
  const { status, latencyMs } = useApiHealth()
  const c = copy[status]
  return (
    <Tooltip content={status === 'up' && latencyMs !== undefined ? `Backend respondendo em ${latencyMs} ms` : c.label}>
      <div role="status" className="flex items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-1 text-xs">
        <span className={cn('size-2 rounded-full', c.dot, status === 'checking' && '[animation:pulse-dot_1.2s_infinite]')} />
        {!compact && <span className={cn('font-medium', c.text)}>{c.label}</span>}
      </div>
    </Tooltip>
  )
}
