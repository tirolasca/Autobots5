import { useState } from 'react'
import { Badge, Select, type Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { formatCurrency, formatDate, formatNumber, parseDate } from '@/lib/format'
import { can } from '@/lib/permissions'
import type { Mercadoria } from '@/types/api'
import { MercadoriaForm } from '../forms/MercadoriaForm'
import { useMercadorias } from '../lib/hooks'
import { matches } from '../lib/utils'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'

type Filtro = 'todos' | 'sem-estoque' | 'vencidas'
const vencida = (m: Mercadoria) => {
  const v = parseDate(m.validade)
  return !!v && v.getTime() < Date.now()
}

export default function MercadoriasPage() {
  const { user } = useAuth()
  const query = useMercadorias()
  const [filtro, setFiltro] = useState<Filtro>('todos')

  const columns: Column<Mercadoria>[] = [
    { key: 'nome', header: 'Mercadoria', sortValue: (m) => m.nome, cell: (m) => <span className="font-medium">{m.nome}</span> },
    {
      key: 'quantidade',
      header: 'Estoque',
      align: 'right',
      sortValue: (m) => m.quantidade,
      cell: (m) => (m.quantidade <= 0 ? <Badge tone="danger">Sem estoque</Badge> : formatNumber(m.quantidade)),
    },
    { key: 'valor', header: 'Valor', align: 'right', sortValue: (m) => m.valor, cell: (m) => formatCurrency(m.valor) },
    {
      key: 'validade',
      header: 'Validade',
      hideOnMobile: true,
      sortValue: (m) => parseDate(m.validade)?.getTime(),
      cell: (m) => (vencida(m) ? <Badge tone="warning">Vencida {formatDate(m.validade)}</Badge> : formatDate(m.validade)),
    },
    { key: 'cadastro', header: 'Cadastro', hideOnMobile: true, sortValue: (m) => parseDate(m.cadastro)?.getTime(), cell: (m) => formatDate(m.cadastro) },
  ]

  return (
    <ResourcePage<Mercadoria>
      title="Mercadorias"
      description="Estoque de peças e produtos disponíveis para venda."
      singular="mercadoria"
      newLabel="Nova mercadoria"
      rows={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(m) => m.id ?? m.nome}
      rowLabel={(m) => m.nome}
      searchPlaceholder="Buscar por nome ou descrição..."
      matchesSearch={(m, t) => matches(t, m.nome, m.descricao)}
      extraFilter={(m) => (filtro === 'sem-estoque' ? m.quantidade <= 0 : filtro === 'vencidas' ? vencida(m) : true)}
      filters={
        <Select aria-label="Filtrar por situação" value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)} className="w-44">
          <option value="todos">Todas</option>
          <option value="sem-estoque">Sem estoque</option>
          <option value="vencidas">Vencidas</option>
        </Select>
      }
      canCreate={can(user, 'mercadorias', 'criar')}
      canEdit={() => can(user, 'mercadorias', 'editar')}
      canDelete={() => can(user, 'mercadorias', 'excluir')}
      deletePath={(m) => `/mercadoria/excluir/${m.id}`}
      deleteWarning="Mercadorias presentes em vendas não podem ser excluídas."
      renderForm={(ctx) => <MercadoriaForm {...ctx} />}
      renderDetails={({ open, row, onClose }) => (
        <DetailsDrawer
          open={open}
          onClose={onClose}
          title={row?.nome ?? 'Mercadoria'}
          items={
            row
              ? [
                  { label: 'Código', value: row.id },
                  { label: 'Valor unitário', value: formatCurrency(row.valor) },
                  { label: 'Estoque', value: formatNumber(row.quantidade) },
                  { label: 'Fabricação', value: formatDate(row.fabricao) },
                  { label: 'Validade', value: formatDate(row.validade) },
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
