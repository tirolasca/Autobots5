import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Field, Input, Textarea } from '@/components/ui'
import { apiPost, apiPut } from '@/lib/api'
import type { Servico } from '@/types/api'
import { useApiMutation } from '../lib/hooks'
import { numberToField, parseDecimal } from '../lib/utils'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'
import type { FormCtx } from '../ui/ResourcePage'

const schema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome do serviço'),
  descricao: z.string(),
  valor: z.string().refine((v) => parseDecimal(v) > 0, 'Informe um valor maior que zero'),
})
type Values = z.infer<typeof schema>

function Body({ row, onClose }: { row: Servico | null; onClose: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { nome: row?.nome ?? '', descricao: row?.descricao ?? '', valor: numberToField(row?.valor) },
  })
  const mutation = useApiMutation({
    fn: (v: Values) => {
      const body = { nome: v.nome.trim(), descricao: v.descricao.trim() || null, valor: parseDecimal(v.valor) }
      return row?.id ? apiPut('/servico/atualizar', { id: row.id, ...body }) : apiPost('/servico/cadastro', body)
    },
    success: row ? 'Serviço atualizado' : 'Serviço cadastrado',
    onSuccess: onClose,
  })
  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Dados do serviço">
        <Field label="Nome" required error={errors.nome?.message} className="sm:col-span-2">
          {(p) => <Input {...p} autoFocus {...register('nome')} />}
        </Field>
        <Field label="Descrição" className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={2} {...register('descricao')} />}
        </Field>
        <Field label="Valor (R$)" required error={errors.valor?.message}>
          {(p) => <Input {...p} inputMode="decimal" placeholder="0,00" {...register('valor')} />}
        </Field>
      </FormSection>
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function ServicoForm({ open, row, onClose }: FormCtx<Servico>) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? 'Editar serviço' : 'Novo serviço'}>
      <Body row={row} onClose={onClose} />
    </FormShell>
  )
}
