import { Plus, Unlink } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Button, EmptyState, Select } from '@/components/ui'
import { apiDelete, apiPut } from '@/lib/api'
import { useApiMutation } from '../lib/hooks'

interface Props<T extends { id?: number }> {
  title: string
  singular: string
  /** Ex.: /empresa/3/usuario */
  basePath: string
  associated: T[]
  /** Todos os registros existentes (candidatos à associação). */
  all: T[] | undefined
  allLoading?: boolean
  label: (item: T) => string
  renderItem?: (item: T) => ReactNode
  canEdit: boolean
}

/** Associa/desassocia registros existentes a uma empresa (PUT/DELETE /empresa/{id}/<recurso>/{filhoId}). */
export function AssociationManager<T extends { id?: number }>(p: Props<T>) {
  const [choice, setChoice] = useState('')
  const taken = useMemo(() => new Set(p.associated.map((i) => i.id)), [p.associated])
  const candidates = (p.all ?? []).filter((i) => !taken.has(i.id))

  const add = useApiMutation({
    fn: (id: string) => apiPut(`${p.basePath}/${id}`),
    success: `${p.title}: associação adicionada`,
    onSuccess: () => setChoice(''),
  })
  const remove = useApiMutation({
    fn: (id: number) => apiDelete(`${p.basePath}/${id}`),
    success: `${p.title}: associação removida`,
  })

  return (
    <section className="mt-6 first:mt-0">
      <h3 className="mb-2 text-sm font-semibold text-fg">{p.title}</h3>
      {p.canEdit && (
        <div className="mb-3 flex gap-2">
          <Select aria-label={`Selecionar ${p.singular} para associar`} value={choice} onChange={(e) => setChoice(e.target.value)} disabled={p.allLoading}>
            <option value="">{candidates.length ? `Selecionar ${p.singular}...` : `Nenhum ${p.singular} disponível`}</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {p.label(c)}
              </option>
            ))}
          </Select>
          <Button variant="outline" icon={<Plus className="size-4" />} disabled={!choice} loading={add.isPending} onClick={() => add.mutate(choice)}>
            Associar
          </Button>
        </div>
      )}
      {p.associated.length === 0 ? (
        <EmptyState className="py-6" title={`Nenhum ${p.singular} associado`} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {p.associated.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1 truncate">{p.renderItem ? p.renderItem(item) : p.label(item)}</div>
              {p.canEdit && item.id !== undefined && (
                <Button variant="ghost" size="icon" className="size-8 text-danger" aria-label={`Desassociar ${p.label(item)}`} onClick={() => remove.mutate(item.id as number)}>
                  <Unlink className="size-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
