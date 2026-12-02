import { Activity, RefreshCw } from 'lucide-react'
import { Badge, Button, Card } from '@/components/ui'
import { useApiHealth } from '@/features/system/useApiHealth'

const tone = { up: 'success', down: 'danger', checking: 'warning' } as const
const label = { up: 'Operacional', down: 'Indisponível', checking: 'Verificando' } as const

/** Indicador real: lê GET /actuator/health do backend. */
export function ApiStatusCard() {
  const { status, latencyMs, details, isFetching, refetch } = useApiHealth()
  return (
    <Card className="flex h-full flex-col justify-between p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-fg-muted">Status da API</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
          <Activity className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mt-3 space-y-1">
        <Badge tone={tone[status]} role="status">{label[status]}</Badge>
        <p className="tabular text-xs text-fg-subtle">
          {status === 'up' && latencyMs !== undefined ? `Resposta em ${latencyMs} ms` : details ? `Estado: ${details.status}` : 'Aguardando resposta'}
        </p>
      </div>
      <Button size="sm" variant="ghost" className="mt-2 -ml-2 w-fit" onClick={() => void refetch()} loading={isFetching} icon={<RefreshCw className="size-3.5" />}>
        Verificar agora
      </Button>
    </Card>
  )
}
