import type { AuthUser } from '@/types/api'
import { readJson, removeStorage, writeStorage } from './storage'

/**
 * Sessão JWT.
 *
 * Estratégia de armazenamento (decisão documentada em docs/AUTENTICACAO.md):
 *  - O token vive em memória e é espelhado em sessionStorage — NUNCA em localStorage:
 *    some ao fechar a aba e não é compartilhado entre abas, reduzindo a janela de exposição.
 *  - Cookie httpOnly seria mais resistente a XSS, mas exigiria que o backend emitisse o cookie
 *    e protegesse contra CSRF, e a atividade pede explicitamente Bearer Token. Por isso a
 *    defesa contra XSS é feita por CSP restritiva (vercel.json/nginx.conf), nenhum
 *    dangerouslySetInnerHTML e tokens fora de logs e do histórico do API Explorer.
 */
export interface Session {
  token: string
  /** epoch em ms */
  expiresAt: number
  user: AuthUser
}

const KEY = 'autobots.session'
type Listener = () => void

let current: Session | null = null
let lastEnd: 'logout' | 'expired' | null = null
const listeners = new Set<Listener>()

export function isExpired(session: Session | null, now = Date.now()): boolean {
  return !session || session.expiresAt <= now
}

function load(): Session | null {
  const stored = readJson<Session | null>('session', KEY, null)
  if (!stored || !stored.token || isExpired(stored)) {
    removeStorage('session', KEY)
    return null
  }
  return stored
}
current = load()

function emit() {
  listeners.forEach((listener) => listener())
}

export function getSession(): Session | null {
  if (current && isExpired(current)) {
    endSession('expired')
    return null
  }
  return current
}

/** Leitura sem efeitos colaterais (para useSyncExternalStore). */
export function peekSession(): Session | null {
  return current
}

export function getToken(): string | null {
  return getSession()?.token ?? null
}

export function startSession(session: Session): void {
  current = session
  lastEnd = null
  writeStorage('session', KEY, JSON.stringify(session))
  emit()
}

export function endSession(reason: 'logout' | 'expired' = 'logout'): void {
  const had = current !== null
  current = null
  lastEnd = reason
  removeStorage('session', KEY)
  if (had) emit()
}

/** Motivo do último encerramento (para avisar "sessão expirada" no login). */
export function lastEndReason() {
  return lastEnd
}

export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Lê o payload de um JWT SEM validar assinatura. Serve apenas para exibir/agendar expiração. */
export function decodeJwt(token: string): { sub?: string; exp?: number; iat?: number; perfis?: string[] } | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '='))
    return JSON.parse(json)
  } catch {
    return null
  }
}
