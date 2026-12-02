import { readJson, removeStorage, writeStorage } from '@/lib/storage'
import { newKV, type HttpMethod, type KV, type RequestState } from './utils'

export interface HistoryEntry {
  id: string
  at: number
  method: HttpMethod
  /** Caminho + query já substituídos (sem host e sem token). */
  url: string
  status: number | null
  ms: number | null
  request: RequestState
}

export const HISTORY_LIMIT = 30
export const MAX_BODY_CHARS = 20_000
const KEY = 'autobots.explorer.history'
const SENSITIVE_HEADERS = new Set(['authorization', 'cookie', 'set-cookie', 'proxy-authorization', 'x-api-key'])
const SENSITIVE_QUERY = /token|authorization|senha|password|secret/i

/** Troca valores de campos "senha" por um marcador antes de persistir. */
export function maskSecrets(body: string): string {
  return body.replace(/("senha"\s*:\s*)"(?:\\.|[^"\\])*"/g, '$1"<omitida>"')
}

function sanitizeKV(items: KV[], sensitive: (key: string) => boolean): KV[] {
  return items.map((item) => (sensitive(item.key) ? newKV(item.key, '<omitido>', item.enabled) : { ...item }))
}

/** Remove tudo que é segredo: token, Authorization, senhas; limita o tamanho do corpo. */
export function sanitizeRequest(req: RequestState): RequestState {
  const headers = req.headers.filter((h) => !SENSITIVE_HEADERS.has(h.key.trim().toLowerCase()))
  const body = maskSecrets(req.body)
  return {
    ...req,
    pathVars: { ...req.pathVars },
    headers: headers.map((h) => ({ ...h })),
    query: sanitizeKV(req.query, (k) => SENSITIVE_QUERY.test(k)),
    body: body.length > MAX_BODY_CHARS ? body.slice(0, MAX_BODY_CHARS) : body,
  }
}

/** Insere no topo e mantém no máximo HISTORY_LIMIT itens. */
export function pushHistory(list: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...list].slice(0, HISTORY_LIMIT)
}

export function loadHistory(): HistoryEntry[] {
  const stored = readJson<HistoryEntry[]>('session', KEY, [])
  return Array.isArray(stored) ? stored.slice(0, HISTORY_LIMIT) : []
}

export function saveHistory(list: HistoryEntry[]): void {
  writeStorage('session', KEY, JSON.stringify(list.slice(0, HISTORY_LIMIT)))
}

export function clearStoredHistory(): void {
  removeStorage('session', KEY)
}
