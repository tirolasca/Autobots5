import { useQuery } from '@tanstack/react-query'
import { Banknote, Boxes, Download, ShoppingCart, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, DataTable, ErrorState, Field, Input, PageHeader, Select, StatCard, Tabs, TabsContent, TabsList, TabsTrigger, type Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { useEmpresas } from '@/features/resources/lib/hooks'
import { apiGet, errorMessage } from '@/lib/api'
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '@/lib/format'
import { extractList } from '@/lib/hal'
import type { CatalogoRelatorio, ItemVendido, Mercadoria, Servico, Usuario, VeiculoAtendido, VendaResumo, VendasPeriodo } from '@/types/api'
import { downloadCsv, toCsv } from './csv'

function Toolbar({ onExport, disabled, children }: { onExport: () => void; disabled: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-end gap-3">{children}</div>
      <Button variant="outline" icon={<Download className="size-4" />} onClick={onExport} disabled={disabled}>Exportar CSV</Button>
    </div>
  )
}

function useReport<T>(empresaId: string, suffix: string, map: (raw: unknown) => T, enabled = true) {
  return useQuery({
    queryKey: ['relatorio', empresaId, suffix],
    queryFn: async () => map(await apiGet(`/relatorio/empresa/${empresaId}/${suffix}`)),
    enabled: !!empresaId && enabled,
  })
}

function Result<T>({ q, children }: { q: { isPending: boolean; isFetching: boolean; error: unknown; refetch: () => unknown; data: T | undefined; fetchStatus: string }; children: (d: T) => React.ReactNode }) {
  if (q.fetchStatus === 'idle' && q.data === undefined && !q.error) return <p className="py-8 text-center text-sm text-fg-subtle">Selecione uma empresa para gerar o relatório.</p>
  if (q.error) return <ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} />
  return <>{children(q.data as T)}</>
}

const userCols: Column<Usuario>[] = [
  { key: 'nome', header: 'Nome', sortValue: (u) => u.nome, cell: (u) => <span className="font-medium">{u.nome}</span> },
  { key: 'email', header: 'E-mail', cell: (u) => u.emails?.[0]?.endereco ?? '—' },
  { key: 'doc', header: 'Documento', hideOnMobile: true, cell: (u) => u.documentos?.[0]?.numero ?? '—' },
]

export default function ReportsPage() {
  const { user } = useAuth()
  const empresas = useEmpresas()
  const [empresaId, setEmpresaId] = useState('')
  const [inicio, setInicio] = useState(() => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10))
  const [fim, setFim] = useState(() => new Date().toISOString().slice(0, 10))
  const [soDisponiveis, setSoDisponiveis] = useState('true')

  const clientes = useReport(empresaId, 'clientes', (r) => extractList<Usuario>(r))
  const funcionarios = useReport(empresaId, 'funcionarios', (r) => extractList<Usuario>(r))
  const catalogo = useQuery({
    queryKey: ['relatorio', empresaId, 'catalogo', soDisponiveis],
    queryFn: () => apiGet<CatalogoRelatorio>(`/relatorio/empresa/${empresaId}/catalogo?apenasDisponiveis=${soDisponiveis}`),
    enabled: !!empresaId,
  })
  const periodoValido = !!inicio && !!fim && inicio <= fim
  const vendas = useQuery({
    queryKey: ['relatorio', empresaId, 'vendas', inicio, fim],
    queryFn: () => apiGet<VendasPeriodo>(`/relatorio/empresa/${empresaId}/vendas?inicio=${inicio}&fim=${fim}`),
    enabled: !!empresaId && periodoValido,
  })
  const veiculos = useReport(empresaId, 'veiculos', (r) => extractList<VeiculoAtendido>(r))

  const merc: Column<Mercadoria>[] = [
    { key: 'nome', header: 'Mercadoria', sortValue: (m) => m.nome, cell: (m) => m.nome },
    { key: 'qtd', header: 'Qtd.', align: 'right', sortValue: (m) => m.quantidade, cell: (m) => formatNumber(m.quantidade) },
    { key: 'valor', header: 'Valor', align: 'right', sortValue: (m) => m.valor, cell: (m) => formatCurrency(m.valor) },
    { key: 'cad', header: 'Cadastro', hideOnMobile: true, sortValue: (m) => String(m.cadastro ?? ''), cell: (m) => formatDate(m.cadastro) },
    { key: 'val', header: 'Validade', hideOnMobile: true, cell: (m) => formatDate(m.validade) },
  ]
  const serv: Column<Servico>[] = [
    { key: 'nome', header: 'Serviço', sortValue: (s) => s.nome, cell: (s) => s.nome },
    { key: 'valor', header: 'Valor', align: 'right', sortValue: (s) => s.valor, cell: (s) => formatCurrency(s.valor) },
    { key: 'cad', header: 'Cadastro', sortValue: (s) => String(s.cadastro ?? ''), cell: (s) => formatDate(s.cadastro) },
  ]
  const vend: Column<VendaResumo>[] = [
    { key: 'id', header: 'Venda', sortValue: (v) => v.identificacao, cell: (v) => v.identificacao },
    { key: 'data', header: 'Data', sortValue: (v) => v.cadastro, cell: (v) => formatDate(v.cadastro) },
    { key: 'cli', header: 'Cliente', cell: (v) => v.cliente ?? '—' },
    { key: 'veic', header: 'Veículo', hideOnMobile: true, cell: (v) => v.veiculo ?? '—' },
    { key: 'tot', header: 'Total', align: 'right', sortValue: (v) => v.total, cell: (v) => formatCurrency(v.total) },
  ]
  const itens: Column<ItemVendido>[] = [
    { key: 'tipo', header: 'Tipo', cell: (i) => (i.tipo === 'MERCADORIA' ? 'Mercadoria' : 'Serviço') },
    { key: 'nome', header: 'Item', sortValue: (i) => i.nome, cell: (i) => i.nome },
    { key: 'qtd', header: 'Qtd. vendida', align: 'right', sortValue: (i) => i.quantidadeVendida, cell: (i) => formatNumber(i.quantidadeVendida) },
    { key: 'val', header: 'Valor total', align: 'right', sortValue: (i) => i.valorTotal, cell: (i) => formatCurrency(i.valorTotal) },
  ]
  const veic: Column<VeiculoAtendido>[] = [
    { key: 'modelo', header: 'Veículo', sortValue: (v) => v.modelo, cell: (v) => `${v.modelo} (${v.placa})` },
    { key: 'tipo', header: 'Tipo', hideOnMobile: true, cell: (v) => v.tipo ?? '—' },
    { key: 'prop', header: 'Proprietário', cell: (v) => v.proprietario ?? '—' },
    { key: 'at', header: 'Atendimentos', align: 'right', sortValue: (v) => v.atendimentos, cell: (v) => formatNumber(v.atendimentos) },
    { key: 'ult', header: 'Último', hideOnMobile: true, sortValue: (v) => v.ultimoAtendimento, cell: (v) => formatDateTime(v.ultimoAtendimento) },
  ]

  const csvUsers = (name: string, d: Usuario[]) => downloadCsv(`${name}.csv`, toCsv(['Nome', 'E-mail', 'Documento'], d.map((u) => [u.nome, u.emails?.[0]?.endereco, u.documentos?.[0]?.numero])))
  const tab = (v: string, label: string) => <TabsTrigger value={v}>{label}</TabsTrigger>

  return (
    <>
      <PageHeader title="Relatórios" description={user?.perfis.includes('ADMINISTRADOR') ? 'Consultas por empresa, com exportação em CSV.' : 'Consultas da sua empresa, com exportação em CSV.'} />
      <Card className="p-4">
        <div className="mb-4 max-w-sm">
          <Field label="Empresa" required>
            {(p) => (
              <Select {...p} value={empresaId} onChange={(e) => setEmpresaId(e.target.value)}>
                <option value="">{empresas.isPending ? 'Carregando...' : 'Selecione uma empresa...'}</option>
                {empresas.data?.map((e) => <option key={e.id} value={e.id}>{e.nomeFantasia || e.razaoSocial}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <Tabs defaultValue="vendas">
          <TabsList>{tab('vendas', 'Vendas no período')}{tab('catalogo', 'Mercadorias e serviços')}{tab('veiculos', 'Veículos atendidos')}{tab('clientes', 'Clientes')}{tab('funcionarios', 'Funcionários')}</TabsList>

          <TabsContent value="vendas" className="pt-4">
            <Toolbar disabled={!vendas.data} onExport={() => vendas.data && downloadCsv('vendas-periodo.csv', toCsv(['Venda', 'Data', 'Cliente', 'Funcionário', 'Veículo', 'Mercadorias', 'Serviços', 'Total'], vendas.data.vendas.map((v) => [v.identificacao, formatDate(v.cadastro), v.cliente, v.funcionario, v.veiculo, v.valorMercadorias, v.valorServicos, v.total])))}>
              <Field label="Início">{(p) => <Input {...p} type="date" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value)} />}</Field>
              <Field label="Fim" error={periodoValido ? undefined : 'A data final deve ser posterior à inicial'}>{(p) => <Input {...p} type="date" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} />}</Field>
            </Toolbar>
            <Result q={vendas}>
              {(d) => (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <StatCard label="Vendas" value={d.quantidadeVendas} icon={ShoppingCart} format={formatNumber} />
                    <StatCard label="Mercadorias" value={d.faturamentoMercadorias} icon={Boxes} format={formatCurrency} tone="accent" />
                    <StatCard label="Serviços" value={d.faturamentoServicos} icon={Wrench} format={formatCurrency} tone="warning" />
                    <StatCard label="Faturamento" value={d.faturamento} icon={Banknote} format={formatCurrency} tone="success" />
                  </div>
                  <h3 className="text-sm font-semibold">Itens vendidos</h3>
                  <DataTable data={d.itens} columns={itens} rowKey={(i) => `${i.tipo}-${i.id}`} loading={vendas.isFetching && !d.itens} emptyTitle="Nenhum item vendido no período" />
                  <h3 className="text-sm font-semibold">Vendas</h3>
                  <DataTable data={d.vendas} columns={vend} rowKey={(v) => v.id} emptyTitle="Nenhuma venda no período" />
                </div>
              )}
            </Result>
          </TabsContent>

          <TabsContent value="catalogo" className="pt-4">
            <Toolbar disabled={!catalogo.data} onExport={() => catalogo.data && downloadCsv('catalogo.csv', toCsv(['Tipo', 'Nome', 'Quantidade', 'Valor', 'Cadastro'], [...catalogo.data.mercadorias.map((m) => ['Mercadoria', m.nome, m.quantidade, m.valor, formatDate(m.cadastro)]), ...catalogo.data.servicos.map((s) => ['Serviço', s.nome, '', s.valor, formatDate(s.cadastro)])]))}>
              <Field label="Mostrar">{(p) => <Select {...p} value={soDisponiveis} onChange={(e) => setSoDisponiveis(e.target.value)}><option value="true">Somente disponíveis</option><option value="false">Todos</option></Select>}</Field>
            </Toolbar>
            <Result q={catalogo}>
              {(d) => (
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold">Mercadorias</h3>
                  <DataTable data={d.mercadorias} columns={merc} rowKey={(m) => m.id ?? m.nome} emptyTitle="Nenhuma mercadoria" />
                  <h3 className="text-sm font-semibold">Serviços</h3>
                  <DataTable data={d.servicos} columns={serv} rowKey={(s) => s.id ?? s.nome} emptyTitle="Nenhum serviço" />
                </div>
              )}
            </Result>
          </TabsContent>

          <TabsContent value="veiculos" className="pt-4">
            <Toolbar disabled={!veiculos.data} onExport={() => veiculos.data && downloadCsv('veiculos-atendidos.csv', toCsv(['Modelo', 'Placa', 'Tipo', 'Proprietário', 'Atendimentos', 'Último atendimento'], veiculos.data.map((v) => [v.modelo, v.placa, v.tipo, v.proprietario, v.atendimentos, formatDateTime(v.ultimoAtendimento)])))} />
            <Result q={veiculos}>{(d) => <DataTable data={d} columns={veic} rowKey={(v) => v.id} emptyTitle="Nenhum veículo atendido" />}</Result>
          </TabsContent>

          <TabsContent value="clientes" className="pt-4">
            <Toolbar disabled={!clientes.data} onExport={() => clientes.data && csvUsers('clientes', clientes.data)} />
            <Result q={clientes}>{(d) => <DataTable data={d} columns={userCols} rowKey={(u) => u.id ?? u.nome} emptyTitle="Nenhum cliente nesta empresa" />}</Result>
          </TabsContent>

          <TabsContent value="funcionarios" className="pt-4">
            <Toolbar disabled={!funcionarios.data} onExport={() => funcionarios.data && csvUsers('funcionarios', funcionarios.data)} />
            <Result q={funcionarios}>{(d) => <DataTable data={d} columns={userCols} rowKey={(u) => u.id ?? u.nome} emptyTitle="Nenhum funcionário nesta empresa" />}</Result>
          </TabsContent>
        </Tabs>
      </Card>
    </>
  )
}
