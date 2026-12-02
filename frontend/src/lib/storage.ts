/** Acesso defensivo ao Web Storage (pode lançar exceção em modo privado ou com dados bloqueados). */
type Kind = 'local' | 'session'

function area(kind: Kind): Storage | null {
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

export function readStorage(kind: Kind, key: string): string | null {
  try {
    return area(kind)?.getItem(key) ?? null
  } catch {
    return null
  }
}

export function writeStorage(kind: Kind, key: string, value: string): void {
  try {
    area(kind)?.setItem(key, value)
  } catch {
    /* sem persistência: segue só em memória */
  }
}

export function removeStorage(kind: Kind, key: string): void {
  try {
    area(kind)?.removeItem(key)
  } catch {
    /* ignora */
  }
}

export function readJson<T>(kind: Kind, key: string, fallback: T): T {
  const raw = readStorage(kind, key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}
