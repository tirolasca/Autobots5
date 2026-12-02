import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { HealthResponse } from '@/types/api'

export type ApiStatus = 'up' | 'down' | 'checking'

/** Consulta o /actuator/health real do backend (público) a cada 30 s. */
export function useApiHealth() {
  const query = useQuery({
    queryKey: ['api-health'],
    queryFn: async () => {
      const started = performance.now()
      // 503 (DOWN) também traz corpo; aceitamos qualquer status para ler o estado
      const res = await api.get<HealthResponse>('/actuator/health', { validateStatus: () => true })
      return { status: res.data?.status ?? 'UNKNOWN', httpStatus: res.status, latencyMs: Math.round(performance.now() - started) }
    },
    refetchInterval: 30_000,
    retry: 0,
    staleTime: 15_000,
  })
  const status: ApiStatus = query.isPending ? 'checking' : query.data?.status === 'UP' ? 'up' : 'down'
  return { status, latencyMs: query.data?.latencyMs, details: query.data, isFetching: query.isFetching, refetch: query.refetch }
}
