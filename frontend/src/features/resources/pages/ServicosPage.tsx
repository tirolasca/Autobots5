import { useAuth } from '@/features/auth/auth'
import type { Column } from '@/components/ui'
import { formatCurrency, formatDate, parseDate } from '@/lib/format'
import { can } from '@/lib/permissions'
import type { Servico } from '@/types/api'
import { ServicoForm } from '../forms/ServicoForm'
import { useServicos } from '../lib/hooks'
import { matches } from '../lib/utils'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'

export default function ServicosPage() {
  const { user } = useAuth()
  const query = useServicos()
  const columns: Column<Servico>[] = [
    { key: 'nome', header: 'Serviço', sortValue: (s) => s.nome, cell: (s) => <span className="font-medium">{s.nome}</span> },
    { key: 'descricao', header: 'Descrição', hideOnMobile: true, cell: (s) => <span className="text-fg-muted">{s.descricao || '—'}</span> },
    { key: 'valor', header: 'Valor', align: 'right', sortValue: (s) => s.valor, cell: (s) => formatCurrency(s.valor) },
    { key: 'cadastro', header: 'Cadastro', hideOnMobile: true, sortValue: (s) => parseDate(s.cadastro)?.getTime(), cell: (s) => formatDate(s.cadastro) },
  ]
  return (
    <ResourcePage<Servico>
      title="Serviços"
      description="Catálogo de serviços de manutenção oferecidos pelas lojas."
      singular="serviço"
      newLabel="Novo serviço"
      rows={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(s) => s.id ?? s.nome}
      rowLabel={(s) => s.nome}
      searchPlaceholder="Buscar por nome ou descrição..."
      matchesSearch={(s, t) => matches(t, s.nome, s.descricao)}
      canCreate={can(user, 'servicos', 'criar')}
      canEdit={() => can(user, 'servicos', 'editar')}
      canDelete={() => can(user, 'servicos', 'excluir')}
      deletePath={(s) => `/servico/excluir/${s.id}`}
      deleteWarning="Serviços presentes em vendas não podem ser excluídos."
      renderForm={(ctx) => <ServicoForm {...ctx} />}
      renderDetails={({ open, row, onClose }) => (
        <DetailsDrawer
          open={open}
          onClose={onClose}
          title={row?.nome ?? 'Serviço'}
          items={
            row
              ? [
                  { label: 'Código', value: row.id },
                  { label: 'Valor', value: formatCurrency(row.valor) },
                  { label: 'Cadastro', value: formatDate(row.cadastro) },
                  { label: 'Descrição', value: row.descricao },
                ]
              : []
          }
        />
      )}
    />
  )
}
