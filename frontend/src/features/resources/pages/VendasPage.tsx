import type { Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { formatCurrency, formatDate } from '@/lib/format'
import { can } from '@/lib/permissions'
import type { Venda } from '@/types/api'
import { VendaForm } from '../forms/VendaForm'
import { useVendas } from '../lib/hooks'
import { matches, sum } from '../lib/utils'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'

const totalVenda = (v: Venda) => sum(v.mercadorias.map((m) => m.valor)) + sum(v.servicos.map((s) => s.valor))

export default function VendasPage() {
  const { user } = useAuth()
  const query = useVendas()
  const columns: Column<Venda>[] = [
    { key: 'identificacao', header: 'Identificação', sortValue: (v) => v.identificacao, cell: (v) => <span className="font-medium">{v.identificacao}</span> },
    { key: 'cadastro', header: 'Data', sortValue: (v) => String(v.cadastro ?? ''), cell: (v) => formatDate(v.cadastro) },
    { key: 'cliente', header: 'Cliente', sortValue: (v) => v.cliente?.nome, cell: (v) => v.cliente?.nome ?? '—' },
    { key: 'funcionario', header: 'Funcionário', hideOnMobile: true, cell: (v) => v.funcionario?.nome ?? '—' },
    { key: 'veiculo', header: 'Veículo', hideOnMobile: true, cell: (v) => (v.veiculo ? `${v.veiculo.modelo} (${v.veiculo.placa})` : '—') },
    { key: 'total', header: 'Total', align: 'right', sortValue: totalVenda, cell: (v) => <span className="tabular font-medium">{formatCurrency(totalVenda(v))}</span> },
  ]
  return (
    <ResourcePage<Venda>
      title="Vendas"
      description="Vendas de mercadorias e serviços realizadas pelas lojas."
      singular="venda"
      newLabel="Nova venda"
      rows={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(v) => v.id ?? v.identificacao}
      rowLabel={(v) => v.identificacao}
      searchPlaceholder="Buscar por identificação, cliente ou veículo..."
      matchesSearch={(v, t) => matches(t, v.identificacao, v.cliente?.nome, v.funcionario?.nome, v.veiculo?.placa, v.veiculo?.modelo)}
      canCreate={can(user, 'vendas', 'criar')}
      canEdit={() => can(user, 'vendas', 'editar')}
      canDelete={() => can(user, 'vendas', 'excluir')}
      deletePath={(v) => `/venda/excluir/${v.id}`}
      renderForm={(ctx) => <VendaForm {...ctx} />}
      renderDetails={({ open, row, onClose }) => (
        <DetailsDrawer
          open={open}
          onClose={onClose}
          title={row?.identificacao ?? 'Venda'}
          items={
            row
              ? [
                  { label: 'Data', value: formatDate(row.cadastro) },
                  { label: 'Cliente', value: row.cliente?.nome },
                  { label: 'Funcionário', value: row.funcionario?.nome },
                  { label: 'Veículo', value: row.veiculo ? `${row.veiculo.modelo} (${row.veiculo.placa})` : undefined },
                  { label: 'Total', value: formatCurrency(totalVenda(row)) },
                ]
              : []
          }
        >
          {row && (
            <div className="mt-6 space-y-4 text-sm">
              <section>
                <h3 className="mb-1 font-semibold">Mercadorias</h3>
                {row.mercadorias.length ? row.mercadorias.map((m) => <p key={m.id} className="flex justify-between"><span>{m.nome}</span><span className="tabular">{formatCurrency(m.valor)}</span></p>) : <p className="text-fg-subtle">Nenhuma</p>}
              </section>
              <section>
                <h3 className="mb-1 font-semibold">Serviços</h3>
                {row.servicos.length ? row.servicos.map((s) => <p key={s.id} className="flex justify-between"><span>{s.nome}</span><span className="tabular">{formatCurrency(s.valor)}</span></p>) : <p className="text-fg-subtle">Nenhum</p>}
              </section>
            </div>
          )}
        </DetailsDrawer>
      )}
    />
  )
}
