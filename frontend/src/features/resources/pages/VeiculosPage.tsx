import { useState } from 'react'
import { Badge, Select, type Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { can } from '@/lib/permissions'
import { TIPOS_VEICULO, type Veiculo } from '@/types/api'
import { VeiculoForm } from '../forms/VeiculoForm'
import { useVeiculos } from '../lib/hooks'
import { matches } from '../lib/utils'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'

export default function VeiculosPage() {
  const { user } = useAuth()
  const query = useVeiculos()
  const [tipo, setTipo] = useState('')

  const columns: Column<Veiculo>[] = [
    { key: 'modelo', header: 'Modelo', sortValue: (v) => v.modelo, cell: (v) => <span className="font-medium">{v.modelo}</span> },
    { key: 'placa', header: 'Placa', sortValue: (v) => v.placa, cell: (v) => <span className="font-mono text-[13px]">{v.placa}</span> },
    { key: 'tipo', header: 'Tipo', sortValue: (v) => v.tipo, cell: (v) => <Badge tone="accent">{v.tipo}</Badge> },
    { key: 'proprietario', header: 'Proprietário', hideOnMobile: true, sortValue: (v) => v.proprietario?.nome, cell: (v) => v.proprietario?.nome ?? '—' },
  ]
  return (
    <ResourcePage<Veiculo>
      title="Veículos"
      description="Veículos dos clientes atendidos pelas lojas."
      singular="veículo"
      newLabel="Novo veículo"
      rows={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(v) => v.id ?? v.placa}
      rowLabel={(v) => `${v.modelo} (${v.placa})`}
      searchPlaceholder="Buscar por modelo, placa ou proprietário..."
      matchesSearch={(v, t) => matches(t, v.modelo, v.placa, v.proprietario?.nome)}
      extraFilter={(v) => !tipo || v.tipo === tipo}
      filters={
        <Select aria-label="Filtrar por tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-40">
          <option value="">Todos os tipos</option>
          {TIPOS_VEICULO.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      }
      canCreate={can(user, 'veiculos', 'criar')}
      canEdit={() => can(user, 'veiculos', 'editar')}
      canDelete={() => can(user, 'veiculos', 'excluir')}
      deletePath={(v) => `/veiculo/excluir/${v.id}`}
      deleteWarning="Veículos com vendas registradas não podem ser excluídos."
      renderForm={(ctx) => <VeiculoForm {...ctx} />}
      renderDetails={({ open, row, onClose }) => (
        <DetailsDrawer
          open={open}
          onClose={onClose}
          title={row ? `${row.modelo} (${row.placa})` : 'Veículo'}
          items={
            row
              ? [
                  { label: 'Código', value: row.id },
                  { label: 'Tipo', value: row.tipo },
                  { label: 'Placa', value: row.placa },
                  { label: 'Proprietário', value: row.proprietario?.nome },
                ]
              : []
          }
        />
      )}
    />
  )
}
