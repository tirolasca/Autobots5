import type { AuthUser, Perfil } from '@/types/api'

/**
 * Espelho no cliente das regras de PoliticaAcesso/@PreAuthorize do backend (Tabela 1 da ATVIV),
 * usado apenas para MOSTRAR ou ESCONDER ações. A autorização real é sempre do backend.
 */
export type Recurso =
  | 'dashboard'
  | 'empresas'
  | 'clientes'
  | 'funcionarios'
  | 'fornecedores'
  | 'veiculos'
  | 'mercadorias'
  | 'servicos'
  | 'vendas'
  | 'relatorios'
  | 'apiExplorer'
  | 'configuracoes'
export type Acao = 'ver' | 'criar' | 'editar' | 'excluir'

const ADM: Perfil[] = ['ADMINISTRADOR']
const ADM_GER: Perfil[] = ['ADMINISTRADOR', 'GERENTE']
const EQUIPE: Perfil[] = ['ADMINISTRADOR', 'GERENTE', 'VENDEDOR']

type Regras = Partial<Record<Acao, Perfil[] | 'autenticado'>>

const REGRAS: Record<Recurso, Regras> = {
  dashboard: { ver: 'autenticado' },
  empresas: { ver: ADM, criar: ADM, editar: ADM, excluir: ADM },
  clientes: { ver: EQUIPE, criar: EQUIPE, editar: EQUIPE, excluir: EQUIPE },
  funcionarios: { ver: ADM_GER, criar: ADM_GER, editar: ADM_GER, excluir: ADM_GER },
  fornecedores: { ver: ADM, criar: ADM, editar: ADM, excluir: ADM },
  veiculos: { ver: 'autenticado', criar: EQUIPE, editar: EQUIPE, excluir: EQUIPE },
  mercadorias: { ver: EQUIPE, criar: ADM_GER, editar: ADM_GER, excluir: ADM_GER },
  servicos: { ver: EQUIPE, criar: ADM_GER, editar: ADM_GER, excluir: ADM_GER },
  vendas: { ver: 'autenticado', criar: EQUIPE, editar: ADM_GER, excluir: ADM_GER },
  relatorios: { ver: ADM_GER },
  apiExplorer: { ver: 'autenticado' },
  configuracoes: { ver: 'autenticado' },
}

export function hasRole(user: AuthUser | null | undefined, ...perfis: Perfil[]): boolean {
  return !!user && user.perfis.some((p) => perfis.includes(p))
}

export function can(user: AuthUser | null | undefined, recurso: Recurso, acao: Acao = 'ver'): boolean {
  if (!user) return false
  const regra = REGRAS[recurso][acao]
  if (!regra) return false
  return regra === 'autenticado' || hasRole(user, ...regra)
}

/** Perfis que o usuário pode atribuir ao criar/editar usuários (PoliticaAcesso.perfisGerenciaveis). */
export function manageablePerfis(user: AuthUser | null | undefined): Perfil[] {
  const result = new Set<Perfil>()
  if (hasRole(user, 'ADMINISTRADOR')) ['ADMINISTRADOR', 'GERENTE', 'VENDEDOR', 'CLIENTE', 'FORNECEDOR'].forEach((p) => result.add(p as Perfil))
  if (hasRole(user, 'GERENTE')) ['GERENTE', 'VENDEDOR', 'CLIENTE'].forEach((p) => result.add(p as Perfil))
  if (hasRole(user, 'VENDEDOR')) result.add('CLIENTE')
  return [...result]
}

export function podeGerenciarUsuario(user: AuthUser | null | undefined, perfisDoAlvo: Perfil[]): boolean {
  const permitidos = manageablePerfis(user)
  return perfisDoAlvo.length > 0 && perfisDoAlvo.every((p) => permitidos.includes(p))
}

export const ROTULO_PERFIL: Record<Perfil, string> = {
  ADMINISTRADOR: 'Administrador',
  GERENTE: 'Gerente',
  VENDEDOR: 'Vendedor',
  CLIENTE: 'Cliente',
  FORNECEDOR: 'Fornecedor',
}
