import { buildUrl, hasBody, type RequestState } from './utils'

function quote(text: string): string {
  return `'${text.replace(/'/g, `'\\''`)}'`
}

/** Gera um comando cURL. O token da sessão NUNCA é incluído: vira a variável $TOKEN. */
export function buildCurl(req: RequestState, base: string): string {
  const url = buildUrl(base, req.path, req.pathVars, req.query)
  const parts = [`curl -X ${req.method} ${quote(url)}`]
  if (req.sendToken) parts.push(`-H "Authorization: Bearer $TOKEN"`)
  const body = hasBody(req.method) && req.body.trim() ? req.body : ''
  if (body) parts.push(`-H 'Content-Type: application/json'`)
  for (const header of req.headers) {
    if (header.enabled && header.key.trim() && header.key.trim().toLowerCase() !== 'authorization') {
      parts.push(`-H ${quote(`${header.key.trim()}: ${header.value}`)}`)
    }
  }
  if (body) parts.push(`-d ${quote(body)}`)
  return parts.join(' \\\n  ')
}
