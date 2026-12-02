import { useQuery } from '@tanstack/react-query'
import { Banknote, Boxes, Car, ShoppingCart, UserCog, Users, Wrench, X } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import { Badge, Button, Card, CardHeader, EmptyState, ErrorState, FadeIn, Field, Input, PageHeader, Select, Skeleton, Stagger, StaggerItem, StatCard } from '@/components/ui'
import { apiGet, errorMessage } from '@/lib/api'
import { extractList } from '@/lib/hal'
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/format'
import type { Empresa, ResumoDashboard } from '@/types/api'
import { ApiStatusCard } from './ApiStatusCard'
import { Segmented } from './Segmented'
import { formatIsoDate } from './utils'

// Recharts fica fora do bundle principal: só é baixado quando o dashboard é aberto.
const Charts = lazy(() => import('./Charts'))

function Indicator({ label, value, tone }: { label: string; value: string; tone?: 'warning' | 'danger' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-0">
      <span className="text-[13px] text-fg-muted">{label}</span>
      <span className={tone ? `tabular text-sm font-semibold ${tone === 'danger' ? 'text-danger' : 'text-warning'}` : 'tabular text-sm font-semibold text-fg'}>{value}</span>
    </div>
  )
}

export default function AdminDashboard({ canPickEmpresa }: { canPickEmpresa: boolean }) {
  const [empresaId, setEmpresaId] = useState('')
  const [agrupamento, setAgrupamento] = useState<'MES' | 'DIA'>('MES')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const intervaloInvalido = !!inicio && !!fim && inicio > fim

  const empresas = useQuery({
    queryKey: ['empresas', 'lista'],
    enabled: canPickEmpresa,
    queryFn: async () => extractList<Empresa>(await apiGet<unknown>('/empresa/lista')),
  })

  const params = { empresaId: empresaId || undefined, agrupamento, inicio: inicio || undefined, fim: fim || undefined }
  const resumo = useQuery({
    queryKey: ['relatorio', 'resumo', params],
    enabled: !intervaloInvalido,
    queryFn: () => apiGet<ResumoDashboard>('/relatorio/resumo', { params }),
  })
  const data = resumo.data
  const loading = resumo.isPending && !intervaloInvalido
  const totais = data?.totais
  const ind = data?.indicadores
  const somaFat = (ind?.faturamentoMercadorias ?? 0) + (ind?.faturamentoServicos ?? 0)
  const pctMerc = somaFat > 0 ? ((ind?.faturamentoMercadorias ?? 0) / somaFat) * 100 : 0
  const maxVend = Math.max(0, ...(data?.funcionarios.map((f) => f.faturamento) ?? []))
  const periodo = data ? `${formatIsoDate(data.inicio)} a ${formatIsoDate(data.fim)}` : ''

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={data ? `Indicadores calculados pela API. Período dos gráficos: ${periodo}.` : 'Indicadores calculados pela API.'}
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_auto_1fr_1fr_auto] lg:items-end">
          {canPickEmpresa ? (
            <Field label="Empresa">
              {(p) => (
                <Select {...p} value={empresaId} onChange={(e) => setEmpresaId(e.target.value)} disabled={empresas.isPending}>
                  <option value="">Todas as empresas</option>
                  {empresas.data?.map((e) => (
                    <option key={e.id} value={e.id}>{e.nomeFantasia || e.razaoSocial} (#{e.id})</option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <div className="text-[13px] text-fg-muted">Exibindo todas as empresas (seu perfil não lista empresas individualmente).</div>
          )}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-fg-muted">Agrupamento</span>
            <Segmented label="Agrupamento" value={agrupamento} onChange={setAgrupamento} options={[{ value: 'MES', label: 'Mensal' }, { value: 'DIA', label: 'Diário' }]} />
          </div>
          <Field label="De" error={intervaloInvalido ? 'A data inicial é posterior à final' : undefined} hint={!inicio ? (agrupamento === 'MES' ? 'Padrão: 12 meses' : 'Padrão: 30 dias') : undefined}>
            {(p) => <Input {...p} type="date" value={inicio} max={fim || undefined} onChange={(e) => setInicio(e.target.value)} />}
          </Field>
          <Field label="Até">
            {(p) => <Input {...p} type="date" value={fim} min={inicio || undefined} onChange={(e) => setFim(e.target.value)} />}
          </Field>
          <Button variant="ghost" disabled={!inicio && !fim && !empresaId} onClick={() => { setInicio(''); setFim(''); setEmpresaId('') }} icon={<X className="size-4" />}>
            Limpar
          </Button>
        </div>
      </Card>

      {resumo.isError && !data ? (
        <Card><ErrorState message={errorMessage(resumo.error)} onRetry={() => void resumo.refetch()} /></Card>
      ) : (
        <div className={resumo.isFetching && !loading ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem><StatCard label="Clientes" value={totais?.clientes ?? 0} icon={Users} loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label="Funcionários" value={totais?.funcionarios ?? 0} icon={UserCog} tone="accent" loading={loading} hint="Administradores, gerentes e vendedores" /></StaggerItem>
            <StaggerItem><StatCard label="Veículos" value={totais?.veiculos ?? 0} icon={Car} tone="success" loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label="Mercadorias" value={totais?.mercadorias ?? 0} icon={Boxes} tone="warning" loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label="Serviços" value={totais?.servicos ?? 0} icon={Wrench} tone="accent" loading={loading} /></StaggerItem>
            <StaggerItem><StatCard label="Vendas" value={totais?.vendas ?? 0} icon={ShoppingCart} loading={loading} hint="Total histórico" /></StaggerItem>
            <StaggerItem><StatCard label="Faturamento" value={totais?.faturamento ?? 0} format={formatCurrency} icon={Banknote} tone="success" loading={loading} hint="Mercadorias + serviços vendidos" /></StaggerItem>
            <StaggerItem className="h-full"><ApiStatusCard /></StaggerItem>
          </Stagger>

          <FadeIn delay={0.2} className="mt-6 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader title="Indicadores operacionais" description={periodo ? `Período: ${periodo}` : undefined} />
              <div className="px-5 py-2">
                {loading || !ind ? (
                  <div className="space-y-3 py-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}</div>
                ) : (
                  <>
                    <Indicator label="Ticket médio" value={formatCurrency(ind.ticketMedio)} />
                    <Indicator label="Faturamento em mercadorias" value={formatCurrency(ind.faturamentoMercadorias)} />
                    <Indicator label="Faturamento em serviços" value={formatCurrency(ind.faturamentoServicos)} />
                    <Indicator label="Mercadorias sem estoque" value={formatNumber(ind.mercadoriasSemEstoque)} tone={ind.mercadoriasSemEstoque > 0 ? 'warning' : undefined} />
                    <Indicator label="Mercadorias vencidas" value={formatNumber(ind.mercadoriasVencidas)} tone={ind.mercadoriasVencidas > 0 ? 'danger' : undefined} />
                    <Indicator label="Vendas sem veículo" value={formatNumber(ind.vendasSemVeiculo)} />
                    <div className="py-3" aria-label="Proporção do faturamento: mercadorias e serviços">
                      <div className="flex h-2 overflow-hidden rounded-full bg-surface-2">
                        <div className="bg-[var(--chart-1)]" style={{ width: `${pctMerc}%` }} />
                        <div className="bg-[var(--chart-2)]" style={{ width: somaFat > 0 ? `${100 - pctMerc}%` : '0%' }} />
                      </div>
                      <div className="mt-1.5 flex justify-between text-xs text-fg-subtle">
                        <span>Mercadorias {somaFat > 0 ? `${pctMerc.toFixed(0)}%` : '—'}</span>
                        <span>Serviços {somaFat > 0 ? `${(100 - pctMerc).toFixed(0)}%` : '—'}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </Card>

            <Card className="lg:col-span-1">
              <CardHeader title="Atividades recentes" description="Últimas vendas registradas" actions={<Link to="/vendas" className="text-[13px] text-primary hover:underline">Ver todas</Link>} />
              {loading ? (
                <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : data && data.atividadesRecentes.length > 0 ? (
                <ul>
                  {data.atividadesRecentes.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 last:border-0">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-fg">Venda {v.identificacao}</p>
                        <p className="truncate text-xs text-fg-subtle">{v.cliente ?? 'Sem cliente'} · {formatDateTime(v.cadastro)}</p>
                      </div>
                      <Badge tone="primary" className="tabular shrink-0">{formatCurrency(v.total)}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="Nenhuma venda registrada" description="As vendas aparecerão aqui assim que forem cadastradas." />
              )}
            </Card>

            <Card className="lg:col-span-1">
              <CardHeader title="Ranking de vendedores" description="Faturamento no período dos gráficos" />
              {loading ? (
                <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : data && data.funcionarios.length > 0 ? (
                <ol className="space-y-3 p-5">
                  {data.funcionarios.slice(0, 6).map((f, i) => (
                    <li key={f.id}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-fg"><span className="tabular mr-2 text-fg-subtle">{i + 1}.</span>{f.nome}</span>
                        <span className="tabular shrink-0 font-medium text-fg">{formatCurrency(f.faturamento)}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${maxVend > 0 ? (f.faturamento / maxVend) * 100 : 0}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-fg-subtle">{f.vendas} {f.vendas === 1 ? 'venda' : 'vendas'}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState title="Sem vendas no período" description="Nenhum funcionário registrou vendas no intervalo selecionado." />
              )}
            </Card>
          </FadeIn>

          <div className="mt-6">
            {data ? (
              <Suspense fallback={<div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80" />)}</div>}>
                <Charts resumo={data} />
              </Suspense>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80" />)}</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
