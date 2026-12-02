import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Field, Input } from '@/components/ui'
import { apiPost, apiPut } from '@/lib/api'
import type { Empresa } from '@/types/api'
import { useApiMutation } from '../lib/hooks'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'
import type { FormCtx } from '../ui/ResourcePage'

const schema = z.object({
  razaoSocial: z.string().trim().min(1, 'Informe a razão social'),
  nomeFantasia: z.string(),
})
type Values = z.infer<typeof schema>

function Body({ row, onClose }: { row: Empresa | null; onClose: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { razaoSocial: row?.razaoSocial ?? '', nomeFantasia: row?.nomeFantasia ?? '' } })
  const mutation = useApiMutation({
    fn: (v: Values) => {
      const body = { razaoSocial: v.razaoSocial.trim(), nomeFantasia: v.nomeFantasia.trim() || null }
      return row?.id ? apiPut('/empresa/atualizar', { id: row.id, ...body }) : apiPost('/empresa/cadastro', body)
    },
    success: row ? 'Empresa atualizada' : 'Empresa cadastrada',
    onSuccess: onClose,
  })
  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Dados da empresa" description={row ? undefined : 'Telefones, endereço e vínculos são adicionados nos detalhes, após o cadastro.'}>
        <Field label="Razão social" required error={errors.razaoSocial?.message} className="sm:col-span-2">
          {(p) => <Input {...p} autoFocus {...register('razaoSocial')} />}
        </Field>
        <Field label="Nome fantasia" className="sm:col-span-2">
          {(p) => <Input {...p} {...register('nomeFantasia')} />}
        </Field>
      </FormSection>
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function EmpresaForm({ open, row, onClose }: FormCtx<Empresa>) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? 'Editar empresa' : 'Nova empresa'}>
      <Body row={row} onClose={onClose} />
    </FormShell>
  )
}
