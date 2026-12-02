import axios, { type AxiosError, type AxiosRequestConfig } from 'axios'
import { apiUrl } from './env'
import { endSession, getToken } from './session'

export type ApiErrorKind =
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'validation'
  | 'server'
  | 'unknown'

/** Erro normalizado: todo o app trata falhas de API por este tipo. */
export class ApiError extends Error {
  readonly status: number
  readonly kind: ApiErrorKind
  readonly requestId?: string
  constructor(message: string, status: number, kind: ApiErrorKind, requestId?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.kind = kind
    this.requestId = requestId
  }
}

const TIMEOUT_MS = 60_000 // plano gratuito do Render pode levar ~1 min para "acordar"

export const api = axios.create({
  baseURL: apiUrl,
  timeout: TIMEOUT_MS,
  headers: { Accept: 'application/hal+json, application/json' },
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

function bodyMessage(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined
  const body = data as Record<string, unknown>
  const parts = [body.erro, body.detalhe, body.message].filter((v): v is string => typeof v === 'string' && v !== '')
  return parts.length ? parts.join(' — ') : undefined
}

function kindFor(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'notFound'
  if (status === 409) return 'conflict'
  if (status === 400 || status === 422) return 'validation'
  if (status >= 500) return 'server'
  return 'unknown'
}

const FALLBACK: Record<ApiErrorKind, string> = {
  network:
    'Não foi possível conectar ao servidor. Verifique sua conexão; se o serviço estiver iniciando, aguarde alguns instantes e tente de novo.',
  timeout: 'O servidor demorou demais para responder. Tente novamente em instantes.',
  unauthorized: 'Sua sessão expirou ou as credenciais são inválidas.',
  forbidden: 'Você não tem permissão para realizar esta ação.',
  notFound: 'Registro não encontrado.',
  conflict: 'A operação conflita com dados existentes.',
  validation: 'Os dados enviados são inválidos.',
  server: 'Erro interno no servidor. Tente novamente mais tarde.',
  unknown: 'Não foi possível concluir a operação.',
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isAxiosError(error)) {
    const e = error as AxiosError
    if (e.response) {
      const kind = kindFor(e.response.status)
      const requestId = e.response.headers?.['x-request-id'] as string | undefined
      return new ApiError(bodyMessage(e.response.data) ?? FALLBACK[kind], e.response.status, kind, requestId)
    }
    if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return new ApiError(FALLBACK.timeout, 0, 'timeout')
    return new ApiError(FALLBACK.network, 0, 'network')
  }
  return new ApiError(error instanceof Error ? error.message : FALLBACK.unknown, 0, 'unknown')
}

/** Tratamento global: 401 fora do login encerra a sessão (o guard de rotas redireciona ao login). */
api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const normalized = normalizeError(error)
    const url = axios.isAxiosError(error) ? (error.config?.url ?? '') : ''
    if (normalized.kind === 'unauthorized' && !url.includes('/login')) endSession('expired')
    return Promise.reject(normalized)
  },
)

export function errorMessage(error: unknown): string {
  return normalizeError(error).message
}

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return (await api.get<T>(url, config)).data
}
export async function apiPost<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return (await api.post<T>(url, body, config)).data
}
export async function apiPut<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return (await api.put<T>(url, body, config)).data
}
export async function apiDelete(url: string, config?: AxiosRequestConfig): Promise<void> {
  await api.delete(url, config)
}
