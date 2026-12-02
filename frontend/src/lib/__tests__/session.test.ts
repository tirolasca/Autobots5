import { describe, expect, it } from 'vitest'
import { decodeJwt, isExpired, type Session } from '../session'

const session = (expiresAt: number): Session => ({ token: 't', expiresAt, user: { id: 1, nome: 'a', nomeUsuario: 'a', perfis: [] } })

describe('isExpired', () => {
  it('sessão nula está expirada', () => expect(isExpired(null)).toBe(true))
  it('compara com o relógio informado', () => {
    expect(isExpired(session(1000), 999)).toBe(false)
    expect(isExpired(session(1000), 1000)).toBe(true)
  })
})

describe('decodeJwt', () => {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
  it('lê o payload sem validar assinatura (apenas leitura de exp)', () => {
    expect(decodeJwt(`h.${b64({ sub: 'x', exp: 10 })}.s`)?.exp).toBe(10)
  })
  it('retorna null para token malformado', () => {
    expect(decodeJwt('abc')).toBeNull()
    expect(decodeJwt('a.!!!.c')).toBeNull()
  })
})
