const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const num = new Intl.NumberFormat('pt-BR')
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

export type DateInput = string | number | Date | null | undefined

/** O Jackson pode devolver datas como texto ISO ou como número (epoch). Aceita os dois. */
export function parseDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatCurrency(value: number | null | undefined): string {
  return brl.format(value ?? 0)
}
export function formatCompactCurrency(value: number): string {
  return `R$ ${compact.format(value)}`
}
export function formatNumber(value: number | null | undefined): string {
  return num.format(value ?? 0)
}
export function formatDate(value: DateInput): string {
  const date = parseDate(value)
  return date ? date.toLocaleDateString('pt-BR') : '—'
}
export function formatDateTime(value: DateInput): string {
  const date = parseDate(value)
  return date ? date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'
}
/** yyyy-MM-dd para <input type="date"> */
export function toDateInput(value: DateInput): string {
  const date = parseDate(value)
  if (!date) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
/** Converte yyyy-MM-dd do input para um instante ISO (meio-dia local, evita virar o dia por fuso). */
export function fromDateInput(value: string): string {
  return new Date(`${value}T12:00:00`).toISOString()
}
export function formatPhone(ddd: string, numero: string): string {
  return `(${ddd.replace(/^0+/, '') || ddd}) ${numero.length > 4 ? `${numero.slice(0, -4)}-${numero.slice(-4)}` : numero}`
}
/** "2026-03" -> "mar/26"; "2026-03-15" -> "15/03" */
export function formatPeriod(period: string): string {
  const parts = period.split('-')
  if (parts.length === 2) {
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1)
    return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('. de ', '/').replace(' de ', '/')
  }
  if (parts.length === 3) return `${parts[2]}/${parts[1]}`
  return period
}
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
