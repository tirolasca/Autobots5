import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Button } from './button'
import { Select } from './form'
import { EmptyState, Skeleton } from './surfaces'

export interface Column<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  /** Quando informado, a coluna é ordenável por este valor. */
  sortValue?: (row: T) => string | number | null | undefined
  align?: 'left' | 'right'
  className?: string
  /** Oculta a coluna em telas pequenas. */
  hideOnMobile?: boolean
}

interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string | number
  loading?: boolean
  pageSize?: number
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => ReactNode
  caption?: string
}

type Sort = { key: string; dir: 'asc' | 'desc' } | null

function compare(a: string | number | null | undefined, b: string | number | null | undefined): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'pt-BR', { sensitivity: 'base', numeric: true })
}

/** Tabela com ordenação, paginação no cliente, skeleton de carregamento e estado vazio. */
export function DataTable<T>({
  data,
  columns,
  rowKey,
  loading,
  pageSize: initialPageSize = 10,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription,
  emptyAction,
  onRowClick,
  rowActions,
  caption,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<Sort>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const sorted = useMemo(() => {
    if (!sort) return data
    const column = columns.find((c) => c.key === sort.key)
    if (!column?.sortValue) return data
    const get = column.sortValue
    const factor = sort.dir === 'asc' ? 1 : -1
    return [...data].sort((a, b) => factor * compare(get(a), get(b)))
  }, [data, columns, sort])

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pages - 1)
  const visible = sorted.slice(current * pageSize, current * pageSize + pageSize)

  function toggleSort(key: string) {
    setPage(0)
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))
  }

  const hasActions = !!rowActions

  return (
    <div className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-border bg-surface-2/60">
              {columns.map((column) => {
                const active = sort?.key === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(
                      'whitespace-nowrap px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-fg-subtle',
                      column.align === 'right' ? 'text-right' : 'text-left',
                      column.hideOnMobile && 'hidden md:table-cell',
                    )}
                  >
                    {column.sortValue ? (
                      <button
                        onClick={() => toggleSort(column.key)}
                        className={cn('inline-flex items-center gap-1 uppercase tracking-wide hover:text-fg', active && 'text-fg')}
                      >
                        {column.header}
                        {active ? sort?.dir === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ChevronsUpDown className="size-3 opacity-50" />}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                )
              })}
              {hasActions && <th scope="col" className="w-px px-4 py-2.5"><span className="sr-only">Ações</span></th>}
            </tr>
          </thead>
          <tbody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border last:border-0">
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-4 py-3.5', c.hideOnMobile && 'hidden md:table-cell')}>
                        <Skeleton className="h-4 w-full max-w-40" />
                      </td>
                    ))}
                    {hasActions && <td className="px-4 py-3.5" />}
                  </tr>
                ))
              : visible.map((row) => (
                  <tr
                    key={rowKey(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn('animate-row-in border-b border-border transition-colors last:border-0 hover:bg-primary-soft/40', onRowClick && 'cursor-pointer')}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn('px-4 py-3 align-middle text-fg', column.align === 'right' && 'text-right tabular', column.hideOnMobile && 'hidden md:table-cell', column.className)}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                    {hasActions && (
                      <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        {rowActions(row)}
                      </td>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {!loading && data.length === 0 && <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />}

      {!loading && data.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[13px] text-fg-muted">
          <div className="flex items-center gap-2">
            <span className="tabular">
              {current * pageSize + 1}–{Math.min((current + 1) * pageSize, sorted.length)} de {sorted.length}
            </span>
            <Select
              aria-label="Itens por página"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(0)
              }}
              className="h-8 w-auto py-0 text-[13px]"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / página
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="size-8" aria-label="Página anterior" disabled={current === 0} onClick={() => setPage(current - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="tabular px-2">
              {current + 1} / {pages}
            </span>
            <Button variant="ghost" size="icon" className="size-8" aria-label="Próxima página" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
