import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { Checkbox, Field, Input, Select } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { apiPost, apiPut } from '@/lib/api'
import { formatCurrency, fromDateInput, toDateInput } from '@/lib/format'
import { hasRole } from '@/lib/permissions'
import type { Venda } from '@/types/api'
import { useApiMutation, useMercadorias, useServicos, useUsuarios, useVeiculos } from '../lib/hooks'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'
import type { FormCtx } from '../ui/ResourcePage'

const schema = z
  .object({
    identificacao: z.string().trim().min(1, 'Informe a identificação da venda'),
    cadastro: z.string(),
    clienteId: z.string().min(1, 'Selecione o cliente'),
    funcionarioId: z.string(),
    veiculoId: z.string(),
    mercadorias: z.array(z.string()),
    servicos: z.array(z.string()),
  })
  .superRefine((d, ctx) => {
    if (d.mercadorias.length === 0 && d.servicos.length === 0) ctx.addIssue({ code: 'custom', path: ['mercadorias'], message: 'Selecione ao menos uma mercadoria ou um serviço' })
    if (d.servicos.length > 0 && !d.veiculoId) ctx.addIssue({ code: 'custom', path: ['veiculoId'], message: 'Venda com serviços exige o veículo atendido' })
  })
type Values = z.infer<typeof schema>

function Body({ row, onClose }: { row: Venda | null; onClose: () => void }) {
  const { user } = useAuth()
  const usuarios = useUsuarios()
  const veiculos = useVeiculos()
  const mercadorias = useMercadorias()
  const servicos = useServicos()
  const isVendedor = hasRole(user, 'VENDEDOR') && !hasRole(user, 'ADMINISTRADOR', 'GERENTE')
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      identificacao: row?.identificacao ?? '',
      cadastro: toDateInput(row?.cadastro),
      clienteId: row?.cliente?.id ? String(row.cliente.id) : '',
      funcionarioId: row?.funcionario?.id ? String(row.funcionario.id) : '',
      veiculoId: row?.veiculo?.id ? String(row.veiculo.id) : '',
      mercadorias: row?.mercadorias.map((m) => String(m.id)) ?? [],
      servicos: row?.servicos.map((s) => String(s.id)) ?? [],
    },
  })
  const clienteId = useWatch({ control, name: 'clienteId' })
  const selMerc = useWatch({ control, name: 'mercadorias' })
  const selServ = useWatch({ control, name: 'servicos' })
  const clientes = usuarios.data?.filter((u) => u.perfis.includes('CLIENTE')) ?? []
  const equipe = usuarios.data?.filter((u) => u.perfis.some((p) => p === 'ADMINISTRADOR' || p === 'GERENTE' || p === 'VENDEDOR')) ?? []
  const veiculosDoCliente = veiculos.data?.filter((v) => String(v.proprietario?.id) === clienteId) ?? []
  const total =
    (mercadorias.data ?? []).filter((m) => selMerc.includes(String(m.id))).reduce((s, m) => s + m.valor, 0) +
    (servicos.data ?? []).filter((s) => selServ.includes(String(s.id))).reduce((s, x) => s + x.valor, 0)

  const mutation = useApiMutation({
    fn: (v: Values) => {
      const body = {
        identificacao: v.identificacao.trim(),
        ...(v.cadastro ? { cadastro: fromDateInput(v.cadastro) } : {}),
        cliente: { id: Number(v.clienteId) },
        ...(v.funcionarioId ? { funcionario: { id: Number(v.funcionarioId) } } : {}),
        ...(v.veiculoId ? { veiculo: { id: Number(v.veiculoId) } } : {}),
        mercadorias: v.mercadorias.map((id) => ({ id: Number(id) })),
        servicos: v.servicos.map((id) => ({ id: Number(id) })),
      }
      return row?.id ? apiPut('/venda/atualizar', { id: row.id, ...body }) : apiPost('/venda/cadastro', body)
    },
    success: row ? 'Venda atualizada' : 'Venda registrada',
    onSuccess: onClose,
  })

  const toggle = (name: 'mercadorias' | 'servicos', current: string[], id: string, on: boolean) =>
    setValue(name, on ? [...current, id] : current.filter((x) => x !== id), { shouldValidate: true })

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Venda">
        <Field label="Identificação" required error={errors.identificacao?.message}>
          {(p) => <Input {...p} autoFocus {...register('identificacao')} />}
        </Field>
        <Field label="Data" hint="Em branco, usa a data atual.">
          {(p) => <Input {...p} type="date" {...register('cadastro')} />}
        </Field>
        <Field label="Cliente" required error={errors.clienteId?.message}>
          {(p) => (
            <Select {...p} {...register('clienteId', { onChange: () => setValue('veiculoId', '') })}>
              <option value="">{usuarios.isPending ? 'Carregando...' : 'Selecione...'}</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>{c.nome}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Funcionário" hint={isVendedor ? 'Você será registrado como atendente.' : undefined}>
          {(p) => (
            <Select {...p} disabled={isVendedor} {...register('funcionarioId')}>
              <option value="">{isVendedor ? 'Eu mesmo' : 'Selecione...'}</option>
              {equipe.map((f) => (
                <option key={f.id} value={f.id}>{f.nome}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Veículo atendido" error={errors.veiculoId?.message} className="sm:col-span-2">
          {(p) => (
            <Select {...p} disabled={!clienteId} {...register('veiculoId')}>
              <option value="">{clienteId ? (veiculosDoCliente.length ? 'Nenhum / selecione...' : 'Cliente sem veículos') : 'Selecione o cliente primeiro'}</option>
              {veiculosDoCliente.map((v) => (
                <option key={v.id} value={v.id}>{v.modelo} ({v.placa})</option>
              ))}
            </Select>
          )}
        </Field>
      </FormSection>
      <FormSection title="Itens" description="Mercadorias e serviços cadastrados. O total é a soma dos valores atuais.">
        <Field label="Mercadorias" error={errors.mercadorias?.message} className="sm:col-span-2">
          {() => (
            <Controller control={control} name="mercadorias" render={() => (
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-border p-3" role="group" aria-label="Mercadorias">
                {mercadorias.data?.length ? mercadorias.data.map((m) => (
                  <Checkbox key={m.id} label={`${m.nome} — ${formatCurrency(m.valor)} (estoque ${m.quantidade})`} checked={selMerc.includes(String(m.id))} onChange={(e) => toggle('mercadorias', selMerc, String(m.id), e.target.checked)} />
                )) : <p className="text-sm text-fg-subtle">{mercadorias.isPending ? 'Carregando...' : 'Nenhuma mercadoria cadastrada.'}</p>}
              </div>
            )} />
          )}
        </Field>
        <Field label="Serviços" className="sm:col-span-2">
          {() => (
            <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-border p-3" role="group" aria-label="Serviços">
              {servicos.data?.length ? servicos.data.map((s) => (
                <Checkbox key={s.id} label={`${s.nome} — ${formatCurrency(s.valor)}`} checked={selServ.includes(String(s.id))} onChange={(e) => toggle('servicos', selServ, String(s.id), e.target.checked)} />
              )) : <p className="text-sm text-fg-subtle">{servicos.isPending ? 'Carregando...' : 'Nenhum serviço cadastrado.'}</p>}
            </div>
          )}
        </Field>
        <p className="tabular text-sm sm:col-span-2">Total estimado: <strong>{formatCurrency(total)}</strong></p>
      </FormSection>
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function VendaForm({ open, row, onClose }: FormCtx<Venda>) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? 'Editar venda' : 'Nova venda'} size="lg">
      <Body row={row} onClose={onClose} />
    </FormShell>
  )
}
