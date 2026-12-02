import type { ReactNode } from 'react'
import { Badge, Tabs, TabsContent, TabsList, TabsTrigger, type Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { formatDate, formatDateTime, formatPhone } from '@/lib/format'
import { can, podeGerenciarUsuario, ROTULO_PERFIL, type Recurso } from '@/lib/permissions'
import { TIPOS_DOCUMENTO, type Credencial, type Documento, type Email, type Endereco, type Perfil, type Telefone, type Usuario } from '@/types/api'
import { UsuarioForm } from '../forms/UsuarioForm'
import { useUsuarios } from '../lib/hooks'
import { matches, blank } from '../lib/utils'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'
import { SubResourceManager } from '../ui/SubResourceManager'
import { fromDateInput, toDateInput } from '@/lib/format'

interface Props {
  recurso: Recurso
  perfis: Perfil[]
  title: string
  description: string
  singular: string
  newLabel: string
  deleteWarning?: string
}

function Sub({ children }: { children: ReactNode }) {
  return <div className="space-y-6 pt-4">{children}</div>
}

function UsuarioDetails({ usuario, canManage }: { usuario: Usuario; canManage: boolean }) {
  const base = `/usuario/${usuario.id}`
  return (
    <Tabs defaultValue="contatos" className="mt-6">
      <TabsList>
        <TabsTrigger value="contatos">Contatos</TabsTrigger>
        <TabsTrigger value="documentos">Documentos</TabsTrigger>
        <TabsTrigger value="endereco">Endereço</TabsTrigger>
        <TabsTrigger value="acesso">Acesso</TabsTrigger>
      </TabsList>
      <TabsContent value="contatos">
        <Sub>
          <SubResourceManager<Telefone>
            title="Telefones" singular="telefone" basePath={`${base}/telefone`} items={usuario.telefones ?? []} canEdit={canManage}
            fields={[{ name: 'ddd', label: 'DDD', required: true, placeholder: '11' }, { name: 'numero', label: 'Número', required: true, placeholder: '987654321' }]}
            toValues={(t) => ({ ddd: t.ddd, numero: t.numero })}
            toBody={(v) => ({ ddd: v.ddd?.trim(), numero: v.numero?.trim() })}
            renderItem={(t) => <span className="tabular">{formatPhone(t.ddd, t.numero)}</span>}
          />
          <SubResourceManager<Email>
            title="E-mails" singular="e-mail" basePath={`${base}/email`} items={usuario.emails ?? []} canEdit={canManage}
            fields={[{ name: 'endereco', label: 'E-mail', type: 'email', required: true }]}
            toValues={(e) => ({ endereco: e.endereco })}
            toBody={(v) => ({ endereco: v.endereco?.trim() })}
            renderItem={(e) => e.endereco}
          />
        </Sub>
      </TabsContent>
      <TabsContent value="documentos">
        <Sub>
          <SubResourceManager<Documento>
            title="Documentos" singular="documento" basePath={`${base}/documento`} items={usuario.documentos ?? []} canEdit={canManage}
            fields={[
              { name: 'tipo', label: 'Tipo', type: 'select', options: TIPOS_DOCUMENTO.map((t) => ({ value: t, label: t })) },
              { name: 'numero', label: 'Número', required: true },
              { name: 'dataEmissao', label: 'Data de emissão', type: 'date', required: true },
            ]}
            toValues={(d) => ({ tipo: d.tipo, numero: d.numero, dataEmissao: toDateInput(d.dataEmissao) })}
            toBody={(v) => ({ tipo: v.tipo, numero: v.numero?.trim(), dataEmissao: fromDateInput(v.dataEmissao ?? '') })}
            renderItem={(d) => (
              <span>
                <Badge className="mr-2">{d.tipo}</Badge>
                <span className="font-mono text-[13px]">{d.numero}</span>
                <span className="ml-2 text-xs text-fg-subtle">emitido em {formatDate(d.dataEmissao)}</span>
              </span>
            )}
          />
        </Sub>
      </TabsContent>
      <TabsContent value="endereco">
        <Sub>
          <SubResourceManager<Endereco>
            single title="Endereço" singular="endereço" basePath={`${base}/endereco`} items={usuario.endereco ? [usuario.endereco] : []} canEdit={canManage}
            fields={[
              { name: 'rua', label: 'Rua', required: true },
              { name: 'numero', label: 'Número', required: true },
              { name: 'bairro', label: 'Bairro' },
              { name: 'cidade', label: 'Cidade', required: true },
              { name: 'estado', label: 'Estado' },
              { name: 'codigoPostal', label: 'CEP' },
              { name: 'informacoesAdicionais', label: 'Complemento' },
            ]}
            toValues={(e) => ({ rua: e.rua, numero: e.numero, bairro: e.bairro ?? '', cidade: e.cidade, estado: e.estado ?? '', codigoPostal: e.codigoPostal ?? '', informacoesAdicionais: e.informacoesAdicionais ?? '' })}
            toBody={(v) => Object.fromEntries(Object.entries(v).map(([k, val]) => [k, blank(val) ? null : val.trim()]))}
            renderItem={(e) => (
              <span>
                {e.rua}, {e.numero}
                {e.bairro ? ` — ${e.bairro}` : ''}
                <br />
                <span className="text-fg-muted">{e.cidade}{e.estado ? `/${e.estado}` : ''}{e.codigoPostal ? ` · ${e.codigoPostal}` : ''}</span>
              </span>
            )}
          />
        </Sub>
      </TabsContent>
      <TabsContent value="acesso">
        <Sub>
          <SubResourceManager<Credencial>
            title="Credenciais de acesso" singular="credencial" basePath={`${base}/credencial`} items={usuario.credenciais ?? []} canEdit={canManage}
            fields={[
              { name: 'nomeUsuario', label: 'Nome de usuário', required: true },
              { name: 'senha', label: 'Senha (mín. 8 caracteres)', type: 'password', requiredOnCreate: true, minLength: 8, placeholder: 'Deixe em branco para manter' },
              { name: 'inativo', label: 'Situação', type: 'checkbox', placeholder: 'Credencial inativa (bloqueia o login)' },
            ]}
            toValues={(c) => ({ nomeUsuario: c.tipo === 'USUARIO_SENHA' ? c.nomeUsuario : '', senha: '', inativo: String(!!c.inativo) })}
            toBody={(v, item) => ({
              tipo: 'USUARIO_SENHA',
              nomeUsuario: v.nomeUsuario?.trim(),
              ...(blank(v.senha) ? {} : { senha: v.senha }),
              inativo: v.inativo === 'true',
              ...(item ? {} : {}),
            })}
            renderItem={(c) =>
              c.tipo === 'USUARIO_SENHA' ? (
                <span>
                  <span className="font-medium">{c.nomeUsuario}</span>
                  {c.inativo && <Badge tone="danger" className="ml-2">Inativa</Badge>}
                  <span className="block text-xs text-fg-subtle">Último acesso: {formatDateTime(c.ultimoAcesso)}</span>
                </span>
              ) : (
                <span>Código de barras {c.codigo}</span>
              )
            }
          />
          <p className="text-xs text-fg-subtle">A senha nunca é exibida: o sistema guarda somente o hash.</p>
        </Sub>
      </TabsContent>
    </Tabs>
  )
}

/** Módulo reutilizado por Clientes, Funcionários e Fornecedores (todos são /usuario, separados por perfil). */
export function UsuariosModule({ recurso, perfis, title, description, singular, newLabel, deleteWarning }: Props) {
  const { user } = useAuth()
  const query = useUsuarios()

  const columns: Column<Usuario>[] = [
    {
      key: 'nome',
      header: 'Nome',
      sortValue: (u) => u.nome,
      cell: (u) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{u.nome}</p>
          {u.nomeSocial && <p className="truncate text-xs text-fg-subtle">{u.nomeSocial}</p>}
        </div>
      ),
    },
    { key: 'perfis', header: 'Perfil', cell: (u) => <div className="flex flex-wrap gap-1">{u.perfis.map((p) => <Badge key={p} tone={p === 'ADMINISTRADOR' ? 'danger' : p === 'GERENTE' ? 'warning' : 'primary'}>{ROTULO_PERFIL[p]}</Badge>)}</div> },
    { key: 'email', header: 'E-mail', hideOnMobile: true, cell: (u) => <span className="text-fg-muted">{u.emails?.[0]?.endereco ?? '—'}</span> },
    { key: 'telefone', header: 'Telefone', hideOnMobile: true, cell: (u) => (u.telefones?.[0] ? <span className="tabular">{formatPhone(u.telefones[0].ddd, u.telefones[0].numero)}</span> : '—') },
    { key: 'documento', header: 'Documento', hideOnMobile: true, cell: (u) => (u.documentos?.[0] ? <span className="font-mono text-[13px]">{u.documentos[0].numero}</span> : '—') },
  ]

  const doModulo = (u: Usuario) => u.perfis.some((p) => perfis.includes(p))
  const podeMexer = (u: Usuario) => can(user, recurso, 'editar') && podeGerenciarUsuario(user, u.perfis)

  return (
    <ResourcePage<Usuario>
      title={title}
      description={description}
      singular={singular}
      newLabel={newLabel}
      rows={query.data?.filter(doModulo)}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(u) => u.id ?? u.nome}
      rowLabel={(u) => u.nome}
      searchPlaceholder="Buscar por nome, e-mail ou documento..."
      matchesSearch={(u, t) => matches(t, u.nome, u.nomeSocial, u.emails?.[0]?.endereco, ...(u.documentos ?? []).map((d) => d.numero))}
      canCreate={can(user, recurso, 'criar')}
      canEdit={podeMexer}
      canDelete={(u) => can(user, recurso, 'excluir') && podeGerenciarUsuario(user, u.perfis)}
      deletePath={(u) => `/usuario/excluir/${u.id}`}
      deleteWarning={deleteWarning ?? 'Usuários com vendas ou veículos não podem ser excluídos.'}
      renderForm={(ctx) => <UsuarioForm {...ctx} perfisDoModulo={perfis} singular={singular} />}
      renderDetails={({ open, row, onClose }) => {
        const fresh = query.data?.find((u) => u.id === row?.id) ?? row
        return (
          <DetailsDrawer
            open={open}
            onClose={onClose}
            title={fresh?.nome ?? title}
            description={fresh?.perfis.map((p) => ROTULO_PERFIL[p]).join(', ')}
            items={fresh ? [{ label: 'Código', value: fresh.id }, { label: 'Nome social', value: fresh.nomeSocial }] : []}
          >
            {fresh && <UsuarioDetails usuario={fresh} canManage={podeMexer(fresh)} />}
          </DetailsDrawer>
        )
      }}
    />
  )
}
