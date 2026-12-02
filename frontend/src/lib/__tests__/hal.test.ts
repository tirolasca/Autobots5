import { describe, expect, it } from 'vitest'
import { extractList, stripHal } from '../hal'

describe('extractList', () => {
  it('lê _embedded com qualquer nome de chave', () => {
    expect(extractList({ _embedded: { empresaList: [{ id: 1 }] } })).toEqual([{ id: 1 }])
  })
  it('coleção vazia (sem _embedded) vira []', () => expect(extractList({ _links: {} })).toEqual([]))
  it('aceita array puro e entradas inválidas', () => {
    expect(extractList([1, 2])).toEqual([1, 2])
    expect(extractList(null)).toEqual([])
    expect(extractList('x')).toEqual([])
  })
})

describe('stripHal', () => {
  it('remove _links e _embedded', () => {
    expect(stripHal({ id: 1, nome: 'a', _links: {}, _embedded: {} } as never)).toEqual({ id: 1, nome: 'a' })
  })
})
