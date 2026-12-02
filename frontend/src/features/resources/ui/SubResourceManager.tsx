import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button, ConfirmDialog, Dialog, EmptyState, Field, Input, Select } from '@/components/ui'
import { apiDelete, apiPost, apiPut } from '@/lib/api'
import { useApiMutation } from '../lib/hooks'

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'select' | 'date' | 'password' | 'checkbox' | 'email'
  options?: { value: string; label: string }[]
  required?: boolean
  /** Obrigatório apenas ao criar (ex.: senha). */
  requiredOnCreate?: boolean
  placeholder?: string
  minLength?: number
}
type Values = Record<string, string>

interface Props<T extends { id?: number }> {
  title: string
  singular: string
  /** Ex.: /usuario/5/telefone */
  basePath: string
  items: T[]
  fields: FieldDef[]
  /** Item -> valores iniciais do formulário. */
  toValues: (item: T) => Values
  /** Valores do formulário -> corpo enviado (sem id). */
  toBody: (values: Values, item: T | null) => object
  renderItem: (item: T) => ReactNode
  canEdit: boolean
  /** Recurso de um único registro (endereço): exclusão sem id e no máximo um item. */
  single?: boolean
}

function validate(fields: FieldDef[], values: Values, editing: boolean): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of fields) {
    const v = (values[f.name] ?? '').trim()
    const required = f.required || (f.requiredOnCreate && !editing)
    if (required && !v) errors[f.name] = `Informe ${f.label.toLowerCase()}`
    else if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.name] = 'E-mail inválido'
    else if (v && f.minLength && v.length < f.minLength) errors[f.name] = `Mínimo de ${f.minLength} caracteres`
  }
  return errors
}

/** Lista + formulário em dialog para um sub-recurso (telefone, e-mail, documento, endereço, credencial). */
export function SubResourceManager<T extends { id?: number }>(props: Props<T>) {
  const { title, singular, basePath, items, fields, canEdit, single } = props
  const [editing, setEditing] = useState<{ open: boolean; item: T | null }>({ open: false, item: null })
  const [toDelete, setToDelete] = useState<T | null>(null)
  const [values, setValues] = useState<Values>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  function open(item: T | null) {
    const initial: Values = item ? props.toValues(item) : {}
    for (const f of fields) initial[f.name] ??= f.type === 'select' ? (f.options?.[0]?.value ?? '') : ''
    setValues(initial)
    setErrors({})
    setEditing({ open: true, item })
  }

  const save = useApiMutation({
    fn: (v: Values) => {
      const body = props.toBody(v, editing.item)
      return editing.item ? apiPut(`${basePath}/atualizar`, { id: editing.item.id, ...body }) : apiPost(`${basePath}/cadastro`, body)
    },
    success: editing.item ? `${title}: registro atualizado` : `${title}: registro adicionado`,
    onSuccess: () => setEditing({ open: false, item: null }),
  })
  const remove = useApiMutation({
    fn: (item: T) => apiDelete(single ? `${basePath}/excluir` : `${basePath}/excluir/${item.id}`),
    success: `${title}: registro removido`,
    onSuccess: () => setToDelete(null),
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const found = validate(fields, values, !!editing.item)
    setErrors(found)
    if (Object.keys(found).length === 0) save.mutate(values)
  }

  const canAdd = canEdit && (!single || items.length === 0)

  return (
    <section className="mt-6 first:mt-0">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {canAdd && (
          <Button size="sm" variant="outline" icon={<Plus className="size-3.5" />} onClick={() => open(null)}>
            Adicionar
          </Button>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState className="py-6" title={`Nenhum ${singular} cadastrado`} />
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {items.map((item, i) => (
            <li key={item.id ?? i} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">{props.renderItem(item)}</div>
              {canEdit && (
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="icon" className="size-8" aria-label={`Editar ${singular}`} onClick={() => open(item)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 text-danger" aria-label={`Remover ${singular}`} onClick={() => setToDelete(item)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={editing.open}
        onOpenChange={(o) => !o && setEditing({ open: false, item: null })}
        title={`${editing.item ? 'Editar' : 'Adicionar'} ${singular}`}
        size="sm"
      >
        <form onSubmit={submit} noValidate className="space-y-3">
          {fields.map((f) => (
            <Field key={f.name} label={f.label} required={f.required || (f.requiredOnCreate && !editing.item)} error={errors[f.name]}>
              {(p) =>
                f.type === 'select' ? (
                  <Select {...p} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}>
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                ) : f.type === 'checkbox' ? (
                  <label className="inline-flex items-center gap-2 text-sm">
                    <input id={p.id} type="checkbox" className="size-4 accent-[var(--primary)]" checked={values[f.name] === 'true'} onChange={(e) => setValues({ ...values, [f.name]: String(e.target.checked) })} />
                    {f.placeholder ?? f.label}
                  </label>
                ) : (
                  <Input {...p} type={f.type ?? 'text'} autoComplete={f.type === 'password' ? 'new-password' : 'off'} placeholder={f.placeholder} value={values[f.name] ?? ''} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
                )
              }
            </Field>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEditing({ open: false, item: null })} disabled={save.isPending}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={save.isPending}>
              Salvar
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Remover ${singular}`}
        danger
        confirmLabel="Remover"
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        description="Esta ação não pode ser desfeita."
      />
    </section>
  )
}
