import { describe, expect, it } from 'vitest'
import { toCsv } from '../csv'

describe('toCsv', () => {
  it('usa ; e BOM UTF-8', () => {
    const csv = toCsv(['A', 'B'], [['x', 1]])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toBe('﻿A;B\r\nx;1')
  })
  it('escapa aspas, ; e quebras de linha', () => {
    expect(toCsv(['A'], [['a;b'], ['diz "oi"'], ['l1\nl2']])).toBe('﻿A\r\n"a;b"\r\n"diz ""oi"""\r\n"l1\nl2"')
  })
  it('neutraliza injeção de fórmula, mas preserva números negativos', () => {
    const csv = toCsv(['A'], [['=SOMA(A1)'], ['@cmd'], [-5], ['+1 negócio']])
    expect(csv).toContain("'=SOMA(A1)")
    expect(csv).toContain("'@cmd")
    expect(csv).toContain("'+1 negócio")
    expect(csv).toMatch(/\r\n-5(\r\n|$)/)
  })
  it('null/undefined viram vazio', () => expect(toCsv(['A', 'B'], [[null, undefined]])).toBe('﻿A;B\r\n;'))
})
