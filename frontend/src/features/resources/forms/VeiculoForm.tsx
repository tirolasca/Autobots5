import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Field, Input, Select } from '@/components/ui'
import { apiPost, apiPut } from '@/lib/api'
import { TIPOS_VEICULO, type TipoVeiculo, type Veiculo } from '@/types/api'
import { useApiMutation, useUsuarios } from '../lib/hooks'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'
import type { FormCtx } from '../ui/ResourcePage'

const schema = z.object({
  tipo: z.string().min(1, 'Selecione o tipo'),
  modelo: z.string().trim().min(1, 'Informe o modelo'),
  placa: z.string().trim().min(5, 'Informe a placa').max(10, 'Placa muito longa'),
  proprietario: z.string().min(1, 'Selecione o proprietário'),
})
type Values = z.infer<typeof schema>

function Body({ row, onClose }: { row: Veiculo | null; onClose: () => void }) {
  const usuarios = useUsuarios()
  const clientes = (usuarios.data ?? []).filter((u) => u.perfis.includes('CLIENTE'))
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      tipo: row?.tipo ?? '',
      modelo: row?.modelo ?? '',
      placa: row?.placa ?? '',
      proprietario: row?.proprietario?.id ? String(row.proprietario.id) : '',
    },
  })
  const mutation = useApiMutation({
    fn: (v: Values) => {
      const body = {
        tipo: v.tipo as TipoVeiculo,
        modelo: v.modelo.trim(),
        placa: v.placa.trim().toUpperCase(),
        proprietario: { id: Number(v.proprietario) },
      }
      return row?.id ? apiPut('/veiculo/atualizar', { id: row.id, ...body }) : apiPost('/veiculo/cadastro', body)
    },
    success: row ? 'Veículo atualizado' : 'Veículo cadastrado',
    onSuccess: onClose,
  })
  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Dados do veículo">
        <Field label="Tipo" required error={errors.tipo?.message}>
          {(p) => (
            <Select {...p} {...register('tipo')}>
              <option value="">Selecione...</option>
              {TIPOS_VEICULO.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Placa" required error={errors.placa?.message}>
          {(p) => <Input {...p} className="uppercase" {...register('placa')} />}
        </Field>
        <Field label="Modelo" required error={errors.modelo?.message} className="sm:col-span-2">
          {(p) => <Input {...p} autoFocus {...register('modelo')} />}
        </Field>
        <Field label="Proprietário (cliente)" required error={errors.proprietario?.message} className="sm:col-span-2" hint={usuarios.isLoading ? 'Carregando clientes...' : clientes.length === 0 ? 'Nenhum cliente disponível. Cadastre um cliente primeiro.' : undefined}>
          {(p) => (
            <Select {...p} {...register('proprietario')}>
              <option value="">Selecione...</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </FormSection>
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function VeiculoForm({ open, row, onClose }: FormCtx<Veiculo>) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? 'Editar veículo' : 'Novo veículo'}>
      <Body row={row} onClose={onClose} />
    </FormShell>
  )
}
