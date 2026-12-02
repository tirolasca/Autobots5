import { useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader, EmptyState } from '@/components/ui'
import { formatCompactCurrency, formatCurrency, formatNumber, formatPeriod } from '@/lib/format'
import type { ResumoDashboard } from '@/types/api'
import { agruparTop } from './utils'

const axis = { fontSize: 12, fill: 'var(--fg-subtle)' }
const tooltipStyle = {
  contentStyle: { background: 'var(--elevated)', border: '1px solid var(--border-strong)', borderRadius: 8, color: 'var(--fg)', fontSize: 13 },
  labelStyle: { color: 'var(--fg-muted)' },
  itemStyle: { color: 'var(--fg)' },
}
const color = (i: number) => `var(--chart-${(i % 6) + 1})`

function ChartFrame({ title, description, summary, headers, rows, children }: { title: string; description: string; summary: string; headers: string[]; rows: (string | number)[][]; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <figure className="m-0 p-4">
        <div role="img" aria-label={`${title}. ${summary}`} className="h-64 w-full">
          {children}
        </div>
        <figcaption className="sr-only">
          <table>
            <caption>{title}</caption>
            <thead>
              <tr>{headers.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </figcaption>
      </figure>
    </Card>
  )
}

export default function Charts({ resumo }: { resumo: ResumoDashboard }) {
  const reduced = !!useReducedMotion()
  const animate = !reduced
  const serie = resumo.desempenho.map((p) => ({ ...p, rotulo: formatPeriod(p.periodo) }))
  const totalVendas = serie.reduce((s, p) => s + p.vendas, 0)
  const totalFat = serie.reduce((s, p) => s + p.faturamento, 0)
  const servicos = agruparTop(resumo.distribuicaoServicos, 6)
  const mercadorias = agruparTop(resumo.distribuicaoMercadorias, 8)
  const periodoTxt = `${serie.length} ${resumo.agrupamento === 'DIA' ? 'dias' : 'meses'}`
  const xAxis = <XAxis dataKey="rotulo" tick={axis} axisLine={{ stroke: 'var(--border)' }} tickLine={false} interval="preserveStartEnd" minTickGap={resumo.agrupamento === 'DIA' ? 28 : 12} />
  const grid = <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
  const rotuloTooltip = (l: unknown) => String(l)

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartFrame
        title="Evolução das vendas"
        description={`Quantidade de vendas em ${periodoTxt}`}
        summary={`${formatNumber(totalVendas)} vendas no período.`}
        headers={['Período', 'Vendas']}
        rows={serie.map((p) => [p.rotulo, p.vendas])}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={serie} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <defs>
              <linearGradient id="grad-vendas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            {grid}
            {xAxis}
            <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip {...tooltipStyle} labelFormatter={rotuloTooltip} formatter={(v) => [formatNumber(Number(v)), 'Vendas']} />
            <Area type="monotone" dataKey="vendas" stroke="var(--chart-1)" strokeWidth={2} fill="url(#grad-vendas)" isAnimationActive={animate} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartFrame>

      <ChartFrame
        title="Faturamento por período"
        description={`Soma de mercadorias e serviços em ${periodoTxt}`}
        summary={`Faturamento total de ${formatCurrency(totalFat)} no período.`}
        headers={['Período', 'Faturamento']}
        rows={serie.map((p) => [p.rotulo, formatCurrency(p.faturamento)])}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={serie} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            {grid}
            {xAxis}
            <YAxis tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v))} />
            <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} labelFormatter={rotuloTooltip} formatter={(v) => [formatCurrency(Number(v)), 'Faturamento']} />
            <Bar dataKey="faturamento" fill="var(--chart-2)" radius={[4, 4, 0, 0]} isAnimationActive={animate} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>

      <ChartFrame
        title="Distribuição de serviços"
        description="Serviços mais vendidos no período"
        summary={servicos.length ? `${servicos.length} grupos; o maior é ${servicos[0]?.nome}.` : 'Sem serviços vendidos no período.'}
        headers={['Serviço', 'Quantidade', 'Valor']}
        rows={servicos.map((s) => [s.nome, s.quantidade, formatCurrency(s.valor)])}
      >
        {servicos.length === 0 ? (
          <EmptyState title="Sem serviços vendidos" description="Nenhuma venda com serviços no período selecionado." />
        ) : (
          <div className="flex h-full items-center gap-4">
            <div className="h-full min-w-0 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip {...tooltipStyle} formatter={(v, _n, item) => [`${formatNumber(Number(v))} (${formatCurrency(Number((item.payload as { valor?: number }).valor ?? 0))})`, 'Vendidos']} />
                  <Pie data={servicos} dataKey="quantidade" nameKey="nome" innerRadius="58%" outerRadius="88%" paddingAngle={2} stroke="var(--surface)" isAnimationActive={animate}>
                    {servicos.map((_, i) => <Cell key={i} fill={color(i)} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="w-2/5 min-w-0 space-y-1.5 text-[13px]" aria-hidden>
              {servicos.map((s, i) => (
                <li key={s.nome} className="flex items-center gap-2">
                  <span className="size-2.5 shrink-0 rounded-sm" style={{ background: color(i) }} />
                  <span className="min-w-0 flex-1 truncate text-fg-muted">{s.nome}</span>
                  <span className="tabular text-fg">{s.quantidade}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </ChartFrame>

      <ChartFrame
        title="Distribuição de mercadorias"
        description="Mercadorias mais vendidas no período"
        summary={mercadorias.length ? `${mercadorias.length} grupos; a maior é ${mercadorias[0]?.nome}.` : 'Sem mercadorias vendidas no período.'}
        headers={['Mercadoria', 'Quantidade', 'Valor']}
        rows={mercadorias.map((m) => [m.nome, m.quantidade, formatCurrency(m.valor)])}
      >
        {mercadorias.length === 0 ? (
          <EmptyState title="Sem mercadorias vendidas" description="Nenhuma venda com mercadorias no período selecionado." />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={mercadorias} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="nome" width={120} tick={axis} axisLine={false} tickLine={false} tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)} />
              <Tooltip {...tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [formatNumber(Number(v)), 'Vendidos']} />
              <Bar dataKey="quantidade" radius={[0, 4, 4, 0]} isAnimationActive={animate}>
                {mercadorias.map((_, i) => <Cell key={i} fill={color(i + 2)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartFrame>

      <div className="lg:col-span-2">
        <ChartFrame
          title="Desempenho por período"
          description="Faturamento (barras) e quantidade de vendas (linha)"
          summary={`${formatNumber(totalVendas)} vendas e ${formatCurrency(totalFat)} de faturamento no período.`}
          headers={['Período', 'Vendas', 'Faturamento']}
          rows={serie.map((p) => [p.rotulo, p.vendas, formatCurrency(p.faturamento)])}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={serie} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              {grid}
              {xAxis}
              <YAxis yAxisId="fat" tick={axis} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompactCurrency(Number(v))} />
              <YAxis yAxisId="qtd" orientation="right" tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip {...tooltipStyle} labelFormatter={rotuloTooltip} formatter={(v, name) => [name === 'Faturamento' ? formatCurrency(Number(v)) : formatNumber(Number(v)), String(name)]} />
              <Bar yAxisId="fat" dataKey="faturamento" name="Faturamento" fill="var(--chart-1)" fillOpacity={0.55} radius={[4, 4, 0, 0]} isAnimationActive={animate} />
              <Line yAxisId="qtd" type="monotone" dataKey="vendas" name="Vendas" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={animate} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      </div>
    </div>
  )
}
