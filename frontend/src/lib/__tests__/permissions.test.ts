import { describe, expect, it } from 'vitest'
import type { AuthUser, Perfil } from '@/types/api'
import { can, manageablePerfis, podeGerenciarUsuario } from '../permissions'

const user = (...perfis: Perfil[]): AuthUser => ({ id: 1, nome: 'U', nomeUsuario: 'u', perfis })

describe('can (espelha a Tabela 1 do backend, só para exibir/ocultar)', () => {
  it('nega tudo sem usuário', () => expect(can(null, 'dashboard')).toBe(false))
  it('empresas: apenas administrador', () => {
    expect(can(user('ADMINISTRADOR'), 'empresas', 'criar')).toBe(true)
    expect(can(user('GERENTE'), 'empresas')).toBe(false)
  })
  it('mercadorias: vendedor vê mas não edita', () => {
    expect(can(user('VENDEDOR'), 'mercadorias')).toBe(true)
    expect(can(user('VENDEDOR'), 'mercadorias', 'editar')).toBe(false)
  })
  it('relatórios: administrador e gerente', () => {
    expect(can(user('GERENTE'), 'relatorios')).toBe(true)
    expect(can(user('VENDEDOR'), 'relatorios')).toBe(false)
    expect(can(user('CLIENTE'), 'relatorios')).toBe(false)
  })
  it('cliente só enxerga recursos abertos a autenticados', () => {
    expect(can(user('CLIENTE'), 'vendas')).toBe(true)
    expect(can(user('CLIENTE'), 'clientes')).toBe(false)
  })
})

describe('manageablePerfis / podeGerenciarUsuario', () => {
  it('vendedor gerencia apenas clientes', () => {
    expect(manageablePerfis(user('VENDEDOR'))).toEqual(['CLIENTE'])
    expect(podeGerenciarUsuario(user('VENDEDOR'), ['GERENTE'])).toBe(false)
  })
  it('gerente não gerencia administrador nem fornecedor', () => {
    expect(podeGerenciarUsuario(user('GERENTE'), ['ADMINISTRADOR'])).toBe(false)
    expect(podeGerenciarUsuario(user('GERENTE'), ['FORNECEDOR'])).toBe(false)
    expect(podeGerenciarUsuario(user('GERENTE'), ['VENDEDOR'])).toBe(true)
  })
  it('administrador gerencia todos; alvo sem perfil é negado', () => {
    expect(podeGerenciarUsuario(user('ADMINISTRADOR'), ['FORNECEDOR'])).toBe(true)
    expect(podeGerenciarUsuario(user('ADMINISTRADOR'), [])).toBe(false)
  })
})
