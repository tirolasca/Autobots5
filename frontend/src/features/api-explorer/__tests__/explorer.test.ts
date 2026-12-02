import { describe, expect, it } from 'vitest'
import { buildCurl } from '../curl'
import { maskSecrets, pushHistory, sanitizeRequest, HISTORY_LIMIT, type HistoryEntry } from '../history'
import { accessVerdict, buildUrl, collectLinks, emptyRequest, extractPathVars, missingPathVars, newKV, parseHref, parsePermission } from '../utils'
import { templateFor } from '../templates'

describe('variáveis de caminho e URL', () => {
  it('extrai e valida variáveis', () => {
    expect(extractPathVars('/empresa/{empresaId}/usuario/{filhoId}')).toEqual(['empresaId', 'filhoId'])
    expect(missingPathVars('/a/{id}', { id: ' ' })).toEqual(['id'])
  })
  it('monta URL codificando valores e só com query habilitada', () => {
    const url = buildUrl('https://api.x/', '/a/{id}', { id: 'a b' }, [newKV('q', '1'), newKV('off', '2', false), newKV('', 'x')])
    expect(url).toBe('https://api.x/a/a%20b?q=1')
  })
})

describe('segredos', () => {
  it('mascara senha em corpo JSON', () => expect(maskSecrets('{"nomeUsuario":"a","senha":"s3cr\\"et"}')).toBe('{"nomeUsuario":"a","senha":"<omitida>"}'))
  it('remove Authorization e mascara query sensível no histórico', () => {
    const req = { ...emptyRequest(), headers: [newKV('Authorization', 'Bearer x'), newKV('X-Teste', '1')], query: [newKV('token', 'abc'), newKV('p', '1')] }
    const clean = sanitizeRequest(req)
    expect(clean.headers.map((h) => h.key)).toEqual(['X-Teste'])
    expect(clean.query[0]?.value).toBe('<omitido>')
    expect(clean.query[1]?.value).toBe('1')
  })
  it('limita o histórico', () => {
    let list: HistoryEntry[] = []
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) list = pushHistory(list, { id: String(i), at: i, method: 'GET', url: '/', status: 200, ms: 1, request: emptyRequest() })
    expect(list).toHaveLength(HISTORY_LIMIT)
    expect(list[0]?.id).toBe(String(HISTORY_LIMIT + 4))
  })
  it('cURL nunca inclui o token real', () => {
    const curl = buildCurl({ ...emptyRequest(), path: '/x', sendToken: true }, 'https://api.x')
    expect(curl).toContain('$TOKEN')
    expect(curl).not.toMatch(/Bearer [A-Za-z0-9._-]{10,}/)
  })
})

describe('permissões do catálogo', () => {
  it('interpreta @PreAuthorize', () => {
    expect(parsePermission("hasRole('ADMINISTRADOR')")).toEqual({ kind: 'roles', roles: ['ADMINISTRADOR'] })
    expect(parsePermission("hasAnyRole('ADMINISTRADOR','GERENTE')")).toEqual({ kind: 'roles', roles: ['ADMINISTRADOR', 'GERENTE'] })
    expect(parsePermission('@acesso.podeCadastrarVenda(#corpo)')).toEqual({ kind: 'data' })
    expect(parsePermission('público')).toEqual({ kind: 'public' })
  })
  it('veredito por perfil', () => {
    expect(accessVerdict("hasRole('ADMINISTRADOR')", ['VENDEDOR'])).toBe('denied')
    expect(accessVerdict("hasRole('ADMINISTRADOR')", ['ADMINISTRADOR'])).toBe('ok')
  })
})

describe('HATEOAS e modelos', () => {
  it('coleta links do recurso e de _embedded', () => {
    const links = collectLinks({ _links: { self: { href: '/a' } }, _embedded: { xList: [{ _links: { self: { href: '/a/1' } } }] } })
    expect(links.map((l) => l.href)).toEqual(['/a', '/a/1'])
  })
  it('parseHref separa caminho e query', () => {
    const p = parseHref('http://h/relatorio/resumo?empresaId=2')
    expect(p?.path).toBe('/relatorio/resumo')
    expect(p?.query[0]).toMatchObject({ key: 'empresaId', value: '2' })
  })
  it('modelo de PUT inclui id; tipo desconhecido gera corpo vazio', () => {
    expect(JSON.parse(templateFor('Servico', 'PUT'))).toHaveProperty('id')
    expect(templateFor('Inexistente', 'POST')).toBe('')
  })
})
