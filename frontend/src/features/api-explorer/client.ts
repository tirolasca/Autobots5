import axios from 'axios'
import { apiUrl } from '@/lib/env'
import { getToken } from '@/lib/session'
import { buildUrl, hasBody, type RequestState } from './utils'

/**
 * Cliente próprio do explorer: NÃO usa a instância `api` (cujos interceptores encerram a sessão em
 * 401 e convertem erros). Aqui toda resposta HTTP, inclusive 401/403/500, é mostrada como veio.
 */
const http = axios.create({ timeout: 60_000 })

export interface ExplorerResult {
  status: number
  statusText: string
  ms: number
  size: number
  headers: Record<string, string>
  text: string
  json: unknown
  hasJson: boolean
}

export type FailureKind = 'network' | 'timeout' | 'canceled'
export interface ExplorerFailure {
  kind: FailureKind
  message: string
}

const FAILURE_TEXT: Record<FailureKind, string> = {
  network:
    'Sem resposta do servidor. Causas comuns: backend offline ou iniciando, rede indisponível ou bloqueio de CORS (a origem deste site precisa estar em CORS_ALLOWED_ORIGINS).',
  timeout: 'O servidor não respondeu a tempo (60 s). Se o backend estiver iniciando, tente novamente em instantes.',
  canceled: 'Requisição cancelada.',
}

export async function sendRequest(req: RequestState, signal: AbortSignal): Promise<ExplorerResult> {
  const url = buildUrl(apiUrl, req.path, req.pathVars, req.query)
  const headers: Record<string, string> = { Accept: 'application/hal+json, application/json' }
  if (req.sendToken) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }
  const withBody = hasBody(req.method) && req.body.trim() !== ''
  if (withBody) headers['Content-Type'] = 'application/json'
  for (const h of req.headers) {
    if (h.enabled && h.key.trim() && h.key.trim().toLowerCase() !== 'authorization') headers[h.key.trim()] = h.value
  }
  const started = performance.now()
  try {
    const res = await http.request<string>({
      url,
      method: req.method,
      headers,
      data: withBody ? req.body : undefined,
      signal,
      responseType: 'text',
      transformResponse: [(data: unknown) => data],
      validateStatus: () => true,
    })
    const ms = Math.round(performance.now() - started)
    const text = typeof res.data === 'string' ? res.data : ''
    const flat: Record<string, string> = {}
    for (const [name, value] of Object.entries(res.headers as Record<string, unknown>)) {
      if (value !== undefined && value !== null) flat[name] = String(value)
    }
    let json: unknown = undefined
    let hasJson = false
    if (text.trim()) {
      try {
        json = JSON.parse(text)
        hasJson = true
      } catch {
        /* corpo não é JSON */
      }
    }
    return { status: res.status, statusText: res.statusText, ms, size: new Blob([text]).size, headers: flat, text, json, hasJson }
  } catch (error) {
    let kind: FailureKind = 'network'
    if (axios.isCancel(error)) kind = 'canceled'
    else if (axios.isAxiosError(error) && (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')) kind = 'timeout'
    const failure: ExplorerFailure = { kind, message: FAILURE_TEXT[kind] }
    throw failure
  }
}
