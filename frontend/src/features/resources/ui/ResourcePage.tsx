import { Plus, RefreshCw } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiDelete } from '@/lib/api'
import {
  Button, Card, ConfirmDialog, DataTable, ErrorState, FadeIn, PageHeader, Stagger, StaggerItem, type Column,
} from '@/components/ui'
import { errorMessage } from '@/lib/api'
import { useToast } from '@/components/ui'
import { ROOT } from '../lib/hooks'
import { RowActions } from './RowActions'
import { SearchInput } from './SearchInput'

export interface FormCtx<T> {
  open: boolean
  row: T | null
  onClose: () => void
}
export interface DetailsCtx<T> {
  open: boolean
  row: T | null
  onClose: () => void
}

interface Props<T> {
  title: string
  description: string
  /** singular em minúsculas, ex.: "cliente" */
  singular: string
  newLabel?: string
  rows: T[] | undefined
  isLoading: boolean
  error: unknown
  onRetry: () => void
  columns: Column<T>[]
  rowKey: (row: T) => number | string
  rowLabel: (row: T) => string
  searchPlaceholder?: string
  matchesSearch: (row: T, term: string) => boolean
  filters?: ReactNode
  /** Filtro adicional já aplicado pela página (ex.: perfil, estoque). */
  extraFilter?: (row: T) => boolean
  canCreate: boolean
  canEdit: (row: T) => boolean
  canDelete: (row: T) => boolean
  renderForm: (ctx: FormCtx<T>) => ReactNode
  renderDetails?: (ctx: DetailsCtx<T>) => ReactNode
  /** Caminho DELETE do registro. */
  deletePath: (row: T) => string
  deleteWarning?: string
  headerExtra?: ReactNode
}

/**
 * Página CRUD genérica: busca, filtros, tabela ordenável/paginada, ações por linha, formulário,
 * detalhes (drawer) e exclusão com confirmação. Cada módulo só informa colunas, formulário e endpoints.
 */
export function ResourcePage<T>(props: Props<T>) {
  const { rows, isLoading, error, columns, rowKey } = props
  const queryClient = useQueryClient()
  const toast = useToast()
  const [term, setTerm] = useState('')
  const [form, setForm] = useState<{ open: boolean; row: T | null }>({ open: false, row: null })
  const [details, setDetails] = useState<{ open: boolean; row: T | null }>({ open: false, row: null })
  const [toDelete, setToDelete] = useState<T | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = (rows ?? []).filter((r) => props.matchesSearch(r, term) && (props.extraFilter ? props.extraFilter(r) : true))

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await apiDelete(props.deletePath(toDelete))
      await queryClient.invalidateQueries({ queryKey: [ROOT] })
      toast.success(`${capitalize(props.singular)} excluído com sucesso`)
      setToDelete(null)
    } catch (e) {
      toast.error('Não foi possível excluir', errorMessage(e))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div>
      <PageHeader
        title={props.title}
        description={props.description}
        actions={
          <>
            {props.headerExtra}
            <Button variant="ghost" size="icon" aria-label="Atualizar lista" onClick={props.onRetry}>
              <RefreshCw className="size-4" />
            </Button>
            {props.canCreate && (
              <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, row: null })}>
                {props.newLabel ?? `Novo ${props.singular}`}
              </Button>
            )}
          </>
        }
      />

      <Stagger>
        <StaggerItem>
          <Card>
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <SearchInput value={term} onChange={setTerm} placeholder={props.searchPlaceholder} />
              {props.filters}
              <p className="ml-auto text-[13px] text-fg-muted tabular" aria-live="polite">
                {rows ? `${filtered.length} de ${rows.length}` : ''}
              </p>
            </div>
            {error ? (
              <ErrorState message={errorMessage(error)} onRetry={props.onRetry} />
            ) : (
              <FadeIn>
                <DataTable
                  data={filtered}
                  columns={columns}
                  rowKey={rowKey}
                  loading={isLoading}
                  caption={props.title}
                  emptyTitle={rows && rows.length > 0 ? 'Nada corresponde à busca' : `Nenhum ${props.singular} cadastrado`}
                  emptyDescription={rows && rows.length > 0 ? 'Ajuste a busca ou os filtros.' : undefined}
                  emptyAction={
                    props.canCreate && rows && rows.length === 0 ? (
                      <Button variant="primary" size="sm" icon={<Plus className="size-4" />} onClick={() => setForm({ open: true, row: null })}>
                        {props.newLabel ?? `Novo ${props.singular}`}
                      </Button>
                    ) : undefined
                  }
                  onRowClick={props.renderDetails ? (row) => setDetails({ open: true, row }) : undefined}
                  rowActions={(row) => (
                    <RowActions
                      label={props.rowLabel(row)}
                      onDetails={props.renderDetails ? () => setDetails({ open: true, row }) : undefined}
                      onEdit={props.canEdit(row) ? () => setForm({ open: true, row }) : undefined}
                      onDelete={props.canDelete(row) ? () => setToDelete(row) : undefined}
                    />
                  )}
                />
              </FadeIn>
            )}
          </Card>
        </StaggerItem>
      </Stagger>

      {props.renderForm({ open: form.open, row: form.row, onClose: () => setForm((f) => ({ ...f, open: false })) })}
      {props.renderDetails?.({ open: details.open, row: details.row, onClose: () => setDetails((d) => ({ ...d, open: false })) })}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && !deleting && setToDelete(null)}
        title={`Excluir ${props.singular}`}
        danger
        confirmLabel="Excluir"
        loading={deleting}
        onConfirm={confirmDelete}
        description={
          <>
            <p>
              Tem certeza que deseja excluir <strong className="text-fg">{toDelete ? props.rowLabel(toDelete) : ''}</strong>? Esta ação não pode ser desfeita.
            </p>
            {props.deleteWarning && <p className="mt-2">{props.deleteWarning}</p>}
          </>
        }
      />
    </div>
  )
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
