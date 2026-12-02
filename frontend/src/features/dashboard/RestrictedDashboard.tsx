import { useQuery } from '@tanstack/react-query'
import { Banknote, Car, Info, ShoppingCart, Receipt } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { Badge, Card, CardHeader, EmptyState, ErrorState, FadeIn, PageHeader, Skeleton, Stagger, StaggerItem, StatCard } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { apiGet, errorMessage } from '@/lib/api'
import { formatCurrency, formatDateTime, parseDate } from '@/lib/format'
import { extractList } from '@/lib/hal'
import { hasRole } from '@/lib/permissions'
import type { Veiculo, Venda } from '@/types/api'
import { ApiStatusCard } from './ApiStatusCard'
import { totalDaVenda } from './utils'

/** Dashboard para perfis sem acesso a /relatorio: usa só /venda/lista e /veiculo/lista (já filtrados pelo backend). */
export default function RestrictedDashboard() {
  const { user } = useAuth()
  const vendasQ = useQuery({ queryKey: ['venda', 'lista'], queryFn: async () => extractList<Venda>(await apiGet<unknown>('/venda/lista')) })
  const veiculosQ = useQuery({ queryKey: ['veiculo', 'lista'], queryFn: async () => extractList<Veiculo>(await apiGet<unknown>('/veiculo/lista')) })

  const vendas = vendasQ.data
  const resumo = useMemo(() => {
    const lista = vendas ?? []
    const total = lista.reduce((s, v) => s + totalDaVenda(v), 0)
    const recentes = [...lista].sort((a, b) => (parseDate(b.cadastro)?.getTime() ?? 0) - (parseDate(a.cadastro)?.getTime() ?? 0)).slice(0, 8)
    return { total, ticket: lista.length ? total / lista.length : 0, recentes }
  }, [vendas])

  const cliente = hasRole(user, 'CLIENTE') && !hasRole(user, 'VENDEDOR')
  const loading = vendasQ.isPending || veiculosQ.isPending
  const erro = vendasQ.error ?? veiculosQ.error

  return (
    <div>
      <PageHeader title={cliente ? 'Minha área' : 'Dashboard'} description={`Olá, ${user?.nome ?? ''}.`} />
      <Card className="mb-6 flex gap-3 border-primary/30 bg-primary-soft p-4 text-[13px] text-fg">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p>
          Os indicadores abaixo consideram apenas os registros que o seu perfil pode consultar
          {cliente ? ' (suas compras e seus veículos)' : ' (por exemplo, as vendas feitas por você)'}. Relatórios gerais são exclusivos de administradores e gerentes.
        </p>
      </Card>

      {erro && !vendas && !veiculosQ.data ? (
        <Card><ErrorState message={errorMessage(erro)} onRetry={() => { void vendasQ.refetch(); void veiculosQ.refetch() }} /></Card>
      ) : (
        <>
          <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem><StatCard label={cliente ? 'Minhas compras' : 'Vendas visíveis'} value={vendas?.length ?? 0} icon={ShoppingCart} loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label={cliente ? 'Total gasto' : 'Valor vendido'} value={resumo.total} format={formatCurrency} icon={Banknote} tone="success" loading={loading} hint="Mercadorias + serviços" /></StaggerItem>
            <StaggerItem><StatCard label="Veículos" value={veiculosQ.data?.length ?? 0} icon={Car} tone="accent" loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label="Ticket médio" value={resumo.ticket} format={formatCurrency} icon={Receipt} tone="warning" loading={loading} /></StaggerItem>
          </Stagger>

          <FadeIn delay={0.2} className="mt-6 grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Card>
              <CardHeader title="Vendas recentes" actions={<Link to="/vendas" className="text-[13px] text-primary hover:underline">Ver todas</Link>} />
              {loading ? (
                <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : resumo.recentes.length ? (
                <ul>
                  {resumo.recentes.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 last:border-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">Venda {v.identificacao}</p>
                        <p className="truncate text-xs text-fg-subtle">{v.cliente?.nome ?? 'Sem cliente'} · {formatDateTime(v.cadastro)}</p>
                      </div>
                      <Badge tone="primary" className="tabular shrink-0">{formatCurrency(totalDaVenda(v))}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="Nenhuma venda disponível" description="Não há vendas visíveis para o seu perfil." />
              )}
            </Card>
            <ApiStatusCard />
          </FadeIn>
        </>
      )}
    </div>
  )
}
