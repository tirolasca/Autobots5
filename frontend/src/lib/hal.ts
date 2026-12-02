import type { HalLinks } from '@/types/api'

/**
 * O backend responde em HAL (Spring HATEOAS). Coleções vêm como
 * { _embedded: { <nome>List: [...] }, _links } e, quando vazias, SEM _embedded.
 * Este helper extrai a lista sem depender do nome da chave.
 */
export function extractList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[]
  if (data && typeof data === 'object') {
    const embedded = (data as { _embedded?: Record<string, unknown> })._embedded
    if (embedded) {
      for (const value of Object.values(embedded)) {
        if (Array.isArray(value)) return value as T[]
      }
    }
  }
  return []
}

export function linksOf(data: unknown): HalLinks {
  if (data && typeof data === 'object') {
    const links = (data as { _links?: HalLinks })._links
    if (links) return links
  }
  return {}
}

/** Remove _links/_embedded de um recurso, útil antes de reenviar o objeto numa atualização. */
export function stripHal<T extends object>(resource: T): Omit<T, '_links' | '_embedded'> {
  const copy = { ...(resource as Record<string, unknown>) }
  delete copy._links
  delete copy._embedded
  return copy as Omit<T, '_links' | '_embedded'>
}

export function hrefOf(links: HalLinks, rel: string): string | undefined {
  const link = links[rel]
  if (!link) return undefined
  return Array.isArray(link) ? link[0]?.href : link.href
}
