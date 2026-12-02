/** Texto sem acento e em minúsculas, para busca. */
export function normalize(value: string | null | undefined): string {
  return (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function matches(term: string, ...fields: (string | number | null | undefined)[]): boolean {
  const needle = normalize(term.trim())
  if (!needle) return true
  return fields.some((f) => normalize(String(f ?? '')).includes(needle))
}

/** Aceita "12,5", "1.234,50" ou "12.5". Devolve NaN quando inválido. */
export function parseDecimal(value: string): number {
  const text = value.trim()
  if (text === '') return NaN
  const normalized = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text
  return Number(normalized)
}

export function blank(value: string | null | undefined): boolean {
  return !value || value.trim() === ''
}

export function numberToField(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value).replace('.', ',')
}

export function sum(values: (number | null | undefined)[]): number {
  return values.reduce<number>((acc, v) => acc + (v ?? 0), 0)
}
