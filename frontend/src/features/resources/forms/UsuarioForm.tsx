import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Checkbox, Field, Input, Select } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { apiPost, apiPut } from '@/lib/api'
import { fromDateInput } from '@/lib/format'
import { manageablePerfis, ROTULO_PERFIL } from '@/lib/permissions'
import { stripHal } from '@/lib/hal'
import { TIPOS_DOCUMENTO, type Perfil, type TipoDocumento, type Usuario } from '@/types/api'
import { useApiMutation } from '../lib/hooks'
import { FormActions, FormSection, FormShell } from '../ui/FormShell'

const schema = z
  .object({
    nome: z.string().trim().min(1, 'Informe o nome'),
    nomeSocial: z.string(),
    perfis: z.array(z.string()).min(1, 'Selecione ao menos um perfil'),
    email: z.string().trim().refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail inválido'),
    ddd: z.string().trim().refine((v) => v === '' || /^\d{2,3}$/.test(v), 'DDD inválido'),
    telefone: z.string().trim().refine((v) => v === '' || /^\d{8,9}$/.test(v), 'Use 8 ou 9 dígitos'),
    docTipo: z.string(),
    docNumero: z.string().trim(),
    docEmissao: z.string(),
    nomeUsuario: z.string().trim(),
    senha: z.string(),
  })
  .superRefine((d, ctx) => {
    if ((d.ddd === '') !== (d.telefone === '')) ctx.addIssue({ code: 'custom', path: [d.ddd === '' ? 'ddd' : 'telefone'], message: 'Informe DDD e número' })
    if (d.docNumero && !d.docEmissao) ctx.addIssue({ code: 'custom', path: ['docEmissao'], message: 'Informe a data de emissão' })
    if (d.nomeUsuario && d.senha.length < 8) ctx.addIssue({ code: 'custom', path: ['senha'], message: 'A senha deve ter ao menos 8 caracteres' })
    if (d.senha && !d.nomeUsuario) ctx.addIssue({ code: 'custom', path: ['nomeUsuario'], message: 'Informe o nome de usuário' })
  })
type Values = z.infer<typeof schema>

interface Props {
  open: boolean
  row: Usuario | null
  onClose: () => void
  /** Perfis que este módulo trabalha (ex.: CLIENTE). */
  perfisDoModulo: Perfil[]
  singular: string
}

function Body({ row, onClose, perfisDoModulo }: Omit<Props, 'open' | 'singular'>) {
  const { user } = useAuth()
  const permitidos = perfisDoModulo.filter((p) => manageablePerfis(user).includes(p))
  const editing = !!row?.id
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: row?.nome ?? '',
      nomeSocial: row?.nomeSocial ?? '',
      perfis: row?.perfis ?? (permitidos.length === 1 ? permitidos : []),
      email: '', ddd: '', telefone: '', docTipo: 'CPF', docNumero: '', docEmissao: '', nomeUsuario: '', senha: '',
    },
  })
  const mutation = useApiMutation({
    fn: (v: Values) => {
      if (editing && row) {
        return apiPut('/usuario/atualizar', { ...stripHal({ id: row.id }), id: row.id, nome: v.nome.trim(), nomeSocial: v.nomeSocial.trim() || null, perfis: v.perfis })
      }
      return apiPost('/usuario/cadastro', {
        nome: v.nome.trim(),
        nomeSocial: v.nomeSocial.trim() || null,
        perfis: v.perfis,
        emails: v.email ? [{ endereco: v.email }] : [],
        telefones: v.telefone ? [{ ddd: v.ddd, numero: v.telefone }] : [],
        documentos: v.docNumero ? [{ tipo: v.docTipo as TipoDocumento, numero: v.docNumero, dataEmissao: fromDateInput(v.docEmissao) }] : [],
        credenciais: v.nomeUsuario ? [{ tipo: 'USUARIO_SENHA', nomeUsuario: v.nomeUsuario, senha: v.senha }] : [],
      })
    },
    success: editing ? 'Cadastro atualizado' : 'Cadastro criado',
    onSuccess: onClose,
  })

  return (
    <form onSubmit={handleSubmit((v) => mutation.mutate(v))} noValidate>
      <FormSection title="Identificação">
        <Field label="Nome completo" required error={errors.nome?.message} className="sm:col-span-2">
          {(p) => <Input {...p} autoFocus {...register('nome')} />}
        </Field>
        <Field label="Nome social" className="sm:col-span-2">
          {(p) => <Input {...p} {...register('nomeSocial')} />}
        </Field>
        <Field label="Perfis" required error={errors.perfis?.message} className="sm:col-span-2">
          {() => (
            <Controller
              control={control}
              name="perfis"
              render={({ field }) => (
                <div className="flex flex-wrap gap-x-5 gap-y-2" role="group" aria-label="Perfis">
                  {perfisDoModulo.map((p) => (
                    <Checkbox
                      key={p}
                      label={ROTULO_PERFIL[p]}
                      disabled={!permitidos.includes(p)}
                      checked={field.value.includes(p)}
                      onChange={(e) => field.onChange(e.target.checked ? [...field.value, p] : field.value.filter((x) => x !== p))}
                    />
                  ))}
                </div>
              )}
            />
          )}
        </Field>
      </FormSection>

      {!editing && (
        <>
          <FormSection title="Contato" description="Opcional. Mais contatos podem ser adicionados depois, nos detalhes.">
            <Field label="E-mail" error={errors.email?.message} className="sm:col-span-2">
              {(p) => <Input {...p} type="email" autoComplete="off" {...register('email')} />}
            </Field>
            <Field label="DDD" error={errors.ddd?.message}>
              {(p) => <Input {...p} inputMode="numeric" placeholder="11" {...register('ddd')} />}
            </Field>
            <Field label="Telefone" error={errors.telefone?.message}>
              {(p) => <Input {...p} inputMode="numeric" placeholder="987654321" {...register('telefone')} />}
            </Field>
          </FormSection>
          <FormSection title="Documento" description="Opcional. O número é único no sistema.">
            <Field label="Tipo">
              {(p) => (
                <Select {...p} {...register('docTipo')}>
                  {TIPOS_DOCUMENTO.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Número" error={errors.docNumero?.message}>
              {(p) => <Input {...p} {...register('docNumero')} />}
            </Field>
            <Field label="Data de emissão" error={errors.docEmissao?.message}>
              {(p) => <Input {...p} type="date" {...register('docEmissao')} />}
            </Field>
          </FormSection>
          <FormSection title="Acesso ao sistema" description="Opcional. Informe para permitir que a pessoa faça login. A senha é guardada apenas como hash.">
            <Field label="Nome de usuário" error={errors.nomeUsuario?.message}>
              {(p) => <Input {...p} autoComplete="off" {...register('nomeUsuario')} />}
            </Field>
            <Field label="Senha (mín. 8 caracteres)" error={errors.senha?.message}>
              {(p) => <Input {...p} type="password" autoComplete="new-password" {...register('senha')} />}
            </Field>
          </FormSection>
        </>
      )}
      <FormActions onCancel={onClose} submitting={mutation.isPending} />
    </form>
  )
}

export function UsuarioForm({ open, row, onClose, perfisDoModulo, singular }: Props) {
  return (
    <FormShell open={open} onClose={onClose} title={row ? `Editar ${singular}` : `Novo ${singular}`} size="lg">
      <Body row={row} onClose={onClose} perfisDoModulo={perfisDoModulo} />
    </FormShell>
  )
}
