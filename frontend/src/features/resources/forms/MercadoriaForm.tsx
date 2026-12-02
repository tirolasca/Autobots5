import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Field, Input, Textarea } from '@/components/ui'
import { apiPost, apiPut } from '@/lib/api'
import { fromDateInput, toDateInput } from '@/lib/format'
import type { Mercadoria } from '@/types/api'
import { useApiMutation } from '../lib/hooks'
import { numberToField, parseDecimal } from '../lib/utils'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'
import type { FormCtx } from '../ui/ResourcePage'

const schema = z
  .object({
    nome: z.string().trim().min(1, 'Informe o nome da mercadoria'),
    descricao: z.string(),
    quantidade: z.string().refine((v) => /^\d+$/.test(v.trim()), 'Informe um número inteiro maior ou igual a zero'),
    valor: z.string().refine((v) => parseDecimal(v) > 0, 'Informe um valor maior que zero'),
    fabricao: z.string().min(1, 'Informe a data de fabricação'),
    validade: z.string().min(1, 'Informe a data de validade'),
  })
  .refine((d) => !d.fabricao || !d.validade || d.validade >= d.fabricao, {
    path: ['validade'],
    message: 'A validade não pode ser anterior à fabricação',
  })
type Values = z.infer<typeof schema>

function Body({ row, onClose }: { row: Mercadoria | null; onClose: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: row?.nome ?? '',
      descricao: row?.descricao ?? '',
      quantidade: row ? String(row.quantidade) : '',
      valor: numberToField(row?.valor),
      fabricao: toDateInput(row?.fabricao),
      validade: toDateInput(row?.validade),
    },
  })
  const mutation = useApiMutation({
    fn: (v: Values) => {
      const body = {
        nome: v.nome.trim(),
        descricao: v.descricao.trim() || null,
        quantidade: Number(v.quantidade),
        valor: parseDecimal(v.valor),
        fabricao: fromDateInput(v.fabricao),
        validade: fromDateInput(v.validade),
      }
      return row?.id
        ? apiPut('/mercadoria/atualizar', { id: row.id, ...body })
        : apiPost('/mercadoria/cadastro', { ...body, cadastro: new Date().toISOString() })
    },
    success: row ? 'Mercadoria atualizada' : 'Mercadoria cadastrada',
    onSuccess: onClose,
  })
  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Dados da mercadoria">
        <Field label="Nome" required error={errors.nome?.message} className="sm:col-span-2">
          {(p) => <Input {...p} autoFocus {...register('nome')} />}
        </Field>
        <Field label="Descrição" className="sm:col-span-2">
          {(p) => <Textarea {...p} rows={2} {...register('descricao')} />}
        </Field>
        <Field label="Quantidade em estoque" required error={errors.quantidade?.message}>
          {(p) => <Input {...p} inputMode="numeric" {...register('quantidade')} />}
        </Field>
        <Field label="Valor unitário (R$)" required error={errors.valor?.message}>
          {(p) => <Input {...p} inputMode="decimal" placeholder="0,00" {...register('valor')} />}
        </Field>
        <Field label="Fabricação" required error={errors.fabricao?.message}>
          {(p) => <Input {...p} type="date" {...register('fabricao')} />}
        </Field>
        <Field label="Validade" required error={errors.validade?.message}>
          {(p) => <Input {...p} type="date" {...register('validade')} />}
        </Field>
      </FormSection>
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function MercadoriaForm({ open, row, onClose }: FormCtx<Mercadoria>) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? 'Editar mercadoria' : 'Nova mercadoria'}>
      <Body row={row} onClose={onClose} />
    </FormShell>
  )
}
