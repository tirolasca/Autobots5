import type { EndpointInfo, Perfil } from '@/types/api'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'
export const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE']
export type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger'

export interface KV {
  id: string
  key: string
  value: string
  enabled: boolean
}

export interface RequestState {
  method: HttpMethod
  /** Caminho com variáveis, ex.: /empresa/{id}. */
  path: string
  pathVars: Record<string, string>
  query: KV[]
  headers: KV[]
  body: string
  sendToken: boolean
}

let seq = 0
export function newKV(key = '', value = '', enabled = true): KV {
  seq += 1
  return { id: `kv-${seq}`, key, value, enabled }
}

export function emptyRequest(): RequestState {
  return { method: 'GET', path: '/', pathVars: {}, query: [], headers: [], body: '', sendToken: true }
}

export function hasBody(method: HttpMethod): boolean {
  return method === 'POST' || method === 'PUT'
}

/** Nomes das variáveis de caminho: /empresa/{id}/x/{filhoId} -> ['id', 'filhoId']. */
export function extractPathVars(path: string): string[] {
  const names: string[] = []
  for (const match of path.matchAll(/\{([^}/?]+)\}/g)) {
    const name = match[1]
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

export function missingPathVars(path: string, vars: Record<string, string>): string[] {
  return extractPathVars(path).filter((n) => !(vars[n] ?? '').trim())
}

export function substitutePath(path: string, vars: Record<string, string>): string {
  return path.replace(/\{([^}/?]+)\}/g, (whole, name: string) => {
    const value = (vars[name] ?? '').trim()
    return value ? encodeURIComponent(value) : whole
  })
}

/** Monta "?a=1&b=2" apenas com linhas habilitadas e chave preenchida. */
export function buildQuery(items: KV[]): string {
  const params = new URLSearchParams()
  for (const item of items) {
    if (item.enabled && item.key.trim()) params.append(item.key.trim(), item.value)
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export function joinBase(base: string, path: string): string {
  const cleanBase = base.replace(/\/+$/, '')
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${cleanBase}${cleanPath}`
}

export function buildUrl(base: string, path: string, vars: Record<string, string>, query: KV[]): string {
  return joinBase(base, substitutePath(path, vars)) + buildQuery(query)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function methodTone(method: string): Tone {
  switch (method) {
    case 'GET':
      return 'success'
    case 'POST':
      return 'primary'
    case 'PUT':
      return 'warning'
    case 'DELETE':
      return 'danger'
    default:
      return 'neutral'
  }
}

export function statusTone(status: number): Tone {
  if (status >= 500) return 'danger'
  if (status >= 400) return 'warning'
  if (status >= 300) return 'primary'
  if (status >= 200) return 'success'
  return 'neutral'
}

export function endpointKey(e: Pick<EndpointInfo, 'controlador' | 'operacao' | 'caminho' | 'metodos'>): string {
  return `${e.controlador}#${e.operacao}#${e.metodos.join(',')}#${e.caminho}`
}

/* ------------------------------ permissão ------------------------------ */
export type Access = { kind: 'public' } | { kind: 'auth' } | { kind: 'roles'; roles: string[] } | { kind: 'data' }

/** Interpreta o texto de @PreAuthorize devolvido por /sistema/endpoints. */
export function parsePermission(permissao: string): Access {
  const text = permissao.trim()
  if (text === 'público' || text === 'publico') return { kind: 'public' }
  if (text === 'autenticado' || text === 'isAuthenticated()') return { kind: 'auth' }
  if (text.includes('@')) return { kind: 'data' }
  if (/hasRole|hasAnyRole/.test(text)) {
    const roles = [...text.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1] ?? '').filter(Boolean)
    if (roles.length) return { kind: 'roles', roles }
  }
  return { kind: 'data' }
}

export type AccessVerdict = 'ok' | 'denied' | 'data'

export function accessVerdict(permissao: string, perfis: Perfil[]): AccessVerdict {
  const access = parsePermission(permissao)
  if (access.kind === 'public' || access.kind === 'auth') return 'ok'
  if (access.kind === 'data') return 'data'
  return access.roles.some((r) => perfis.includes(r as Perfil)) ? 'ok' : 'denied'
}

/* -------------------------------- JSON -------------------------------- */
export type JsonTokenType = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct' | 'space' | 'other'
export interface JsonToken {
  type: JsonTokenType
  text: string
}

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\],:]|\s+|[^\s]/gy

/** Tokenizador leve para colorir JSON como spans React (sem innerHTML). Nunca perde caracteres. */
export function tokenizeJson(text: string): JsonToken[] {
  const tokens: JsonToken[] = []
  TOKEN.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = TOKEN.exec(text)) !== null) {
    const [whole, str, colon] = match
    if (str !== undefined) {
      if (colon !== undefined) {
        tokens.push({ type: 'key', text: str })
        tokens.push({ type: 'punct', text: colon })
      } else tokens.push({ type: 'string', text: str })
    } else if (/^\s+$/.test(whole)) tokens.push({ type: 'space', text: whole })
    else if (whole === 'true' || whole === 'false') tokens.push({ type: 'boolean', text: whole })
    else if (whole === 'null') tokens.push({ type: 'null', text: whole })
    else if (/^[{}[\],:]$/.test(whole)) tokens.push({ type: 'punct', text: whole })
    else if (/^-?\d/.test(whole)) tokens.push({ type: 'number', text: whole })
    else tokens.push({ type: 'other', text: whole })
    if (match[0].length === 0) TOKEN.lastIndex += 1
  }
  return tokens
}

export function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'JSON inválido' }
  }
}

/** Retorna o JSON formatado ou null se o texto não for JSON válido. */
export function prettyJson(text: string): string | null {
  const parsed = tryParseJson(text)
  return parsed.ok ? JSON.stringify(parsed.value, null, 2) : null
}

/* ------------------------------- HATEOAS ------------------------------- */
export interface FoundLink {
  group: string
  rel: string
  href: string
}

function linksFrom(group: string, value: unknown, out: FoundLink[]) {
  if (!value || typeof value !== 'object') return
  const links = (value as { _links?: Record<string, unknown> })._links
  if (!links || typeof links !== 'object') return
  for (const [rel, link] of Object.entries(links)) {
    const list = Array.isArray(link) ? link : [link]
    for (const item of list) {
      const href = item && typeof item === 'object' ? (item as { href?: unknown }).href : undefined
      if (typeof href === 'string') out.push({ group, rel, href })
    }
  }
}

/** Links HAL do recurso e dos itens de _embedded, agrupados. */
export function collectLinks(data: unknown): FoundLink[] {
  const out: FoundLink[] = []
  linksFrom('Recurso', data, out)
  if (data && typeof data === 'object') {
    const embedded = (data as { _embedded?: Record<string, unknown> })._embedded
    if (embedded && typeof embedded === 'object') {
      for (const [key, value] of Object.entries(embedded)) {
        if (Array.isArray(value)) value.forEach((item, i) => linksFrom(`${key}[${i}]`, item, out))
      }
    }
  }
  return out
}

/** Converte um href de link HAL em caminho + query para o construtor de requisições. */
export function parseHref(href: string): { path: string; query: KV[] } | null {
  try {
    const url = new URL(href, 'http://placeholder.local')
    const query: KV[] = []
    url.searchParams.forEach((value, key) => query.push(newKV(key, value)))
    return { path: url.pathname, query }
  } catch {
    return null
  }
}
