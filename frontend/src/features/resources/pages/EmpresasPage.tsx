import { Tabs, TabsContent, TabsList, TabsTrigger, type Column } from '@/components/ui'
import { useAuth } from '@/features/auth/auth'
import { formatCurrency, formatDate, formatPhone } from '@/lib/format'
import { can, ROTULO_PERFIL } from '@/lib/permissions'
import type { Empresa, Endereco, Telefone } from '@/types/api'
import { EmpresaForm } from '../forms/EmpresaForm'
import { useEmpresas, useMercadorias, useServicos, useUsuarios, useVendas } from '../lib/hooks'
import { blank, matches } from '../lib/utils'
import { AssociationManager } from '../ui/AssociationManager'
import { DetailsDrawer } from '../ui/DetailsDrawer'
import { ResourcePage } from '../ui/ResourcePage'
import { SubResourceManager } from '../ui/SubResourceManager'

export default function EmpresasPage() {
  const { user } = useAuth()
  const query = useEmpresas()
  const canEdit = can(user, 'empresas', 'editar')
  const usuarios = useUsuarios(canEdit)
  const mercadorias = useMercadorias(canEdit)
  const servicos = useServicos(canEdit)
  const vendas = useVendas(canEdit)

  const columns: Column<Empresa>[] = [
    {
      key: 'razaoSocial',
      header: 'Razão social',
      sortValue: (e) => e.razaoSocial,
      cell: (e) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{e.razaoSocial}</p>
          {e.nomeFantasia && <p className="truncate text-xs text-fg-subtle">{e.nomeFantasia}</p>}
        </div>
      ),
    },
    { key: 'cidade', header: 'Cidade', hideOnMobile: true, cell: (e) => e.endereco?.cidade ?? '—' },
    { key: 'telefone', header: 'Telefone', hideOnMobile: true, cell: (e) => (e.telefones?.[0] ? <span className="tabular">{formatPhone(e.telefones[0].ddd, e.telefones[0].numero)}</span> : '—') },
    { key: 'cadastro', header: 'Cadastro', hideOnMobile: true, sortValue: (e) => String(e.cadastro ?? ''), cell: (e) => formatDate(e.cadastro) },
  ]

  return (
    <ResourcePage<Empresa>
      title="Empresas"
      description="Lojas e oficinas. Cada empresa agrupa seus usuários, estoque, serviços e vendas."
      singular="empresa"
      newLabel="Nova empresa"
      rows={query.data}
      isLoading={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      columns={columns}
      rowKey={(e) => e.id ?? e.razaoSocial}
      rowLabel={(e) => e.razaoSocial}
      searchPlaceholder="Buscar por razão social ou nome fantasia..."
      matchesSearch={(e, t) => matches(t, e.razaoSocial, e.nomeFantasia, e.endereco?.cidade)}
      canCreate={can(user, 'empresas', 'criar')}
      canEdit={() => canEdit}
      canDelete={() => can(user, 'empresas', 'excluir')}
      deletePath={(e) => `/empresa/excluir/${e.id}`}
      deleteWarning="Os vínculos da empresa são desfeitos; usuários, mercadorias, serviços e vendas continuam cadastrados."
      renderForm={(ctx) => <EmpresaForm {...ctx} />}
      renderDetails={({ open, row, onClose }) => {
        const e = query.data?.find((x) => x.id === row?.id) ?? row
        const base = `/empresa/${e?.id}`
        return (
          <DetailsDrawer
            open={open}
            onClose={onClose}
            title={e?.razaoSocial ?? 'Empresa'}
            description={e?.nomeFantasia ?? undefined}
            items={e ? [{ label: 'Código', value: e.id }, { label: 'Cadastro', value: formatDate(e.cadastro) }] : []}
          >
            {e && (
              <Tabs defaultValue="contato" className="mt-6">
                <TabsList>
                  <TabsTrigger value="contato">Contato</TabsTrigger>
                  <TabsTrigger value="usuarios">Usuários</TabsTrigger>
                  <TabsTrigger value="estoque">Estoque e serviços</TabsTrigger>
                  <TabsTrigger value="vendas">Vendas</TabsTrigger>
                </TabsList>
                <TabsContent value="contato">
                  <div className="space-y-6 pt-4">
                    <SubResourceManager<Telefone>
                      title="Telefones" singular="telefone" basePath={`${base}/telefone`} items={e.telefones ?? []} canEdit={canEdit}
                      fields={[{ name: 'ddd', label: 'DDD', required: true }, { name: 'numero', label: 'Número', required: true }]}
                      toValues={(t) => ({ ddd: t.ddd, numero: t.numero })}
                      toBody={(v) => ({ ddd: v.ddd?.trim(), numero: v.numero?.trim() })}
                      renderItem={(t) => <span className="tabular">{formatPhone(t.ddd, t.numero)}</span>}
                    />
                    <SubResourceManager<Endereco>
                      single title="Endereço" singular="endereço" basePath={`${base}/endereco`} items={e.endereco ? [e.endereco] : []} canEdit={canEdit}
                      fields={[
                        { name: 'rua', label: 'Rua', required: true }, { name: 'numero', label: 'Número', required: true },
                        { name: 'bairro', label: 'Bairro' }, { name: 'cidade', label: 'Cidade', required: true },
                        { name: 'estado', label: 'Estado' }, { name: 'codigoPostal', label: 'CEP' }, { name: 'informacoesAdicionais', label: 'Complemento' },
                      ]}
                      toValues={(x) => ({ rua: x.rua, numero: x.numero, bairro: x.bairro ?? '', cidade: x.cidade, estado: x.estado ?? '', codigoPostal: x.codigoPostal ?? '', informacoesAdicionais: x.informacoesAdicionais ?? '' })}
                      toBody={(v) => Object.fromEntries(Object.entries(v).map(([k, val]) => [k, blank(val) ? null : val.trim()]))}
                      renderItem={(x) => <span>{x.rua}, {x.numero} — {x.cidade}{x.estado ? `/${x.estado}` : ''}</span>}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="usuarios">
                  <div className="pt-4">
                    <AssociationManager
                      title="Usuários da empresa" singular="usuário" basePath={`${base}/usuario`} associated={e.usuarios ?? []}
                      all={usuarios.data} allLoading={usuarios.isPending} canEdit={canEdit}
                      label={(u) => `${u.nome} (${u.perfis.map((p) => ROTULO_PERFIL[p]).join(', ')})`}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="estoque">
                  <div className="space-y-6 pt-4">
                    <AssociationManager
                      title="Mercadorias" singular="mercadoria" basePath={`${base}/mercadoria`} associated={e.mercadorias ?? []}
                      all={mercadorias.data} allLoading={mercadorias.isPending} canEdit={canEdit}
                      label={(m) => `${m.nome} — ${m.quantidade} un.`}
                    />
                    <AssociationManager
                      title="Serviços" singular="serviço" basePath={`${base}/servico`} associated={e.servicos ?? []}
                      all={servicos.data} allLoading={servicos.isPending} canEdit={canEdit}
                      label={(s) => `${s.nome} — ${formatCurrency(s.valor)}`}
                    />
                  </div>
                </TabsContent>
                <TabsContent value="vendas">
                  <div className="pt-4">
                    <AssociationManager
                      title="Vendas da empresa" singular="venda" basePath={`${base}/venda`} associated={e.vendas ?? []}
                      all={vendas.data} allLoading={vendas.isPending} canEdit={canEdit}
                      label={(v) => `${v.identificacao} — ${formatDate(v.cadastro)}`}
                    />
                  </div>
                </TabsContent>
              </Tabs>
            )}
          </DetailsDrawer>
        )
      }}
    />
  )
}
