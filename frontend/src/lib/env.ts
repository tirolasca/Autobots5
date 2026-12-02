declare global {
  interface Window {
    __APP_CONFIG__?: { apiUrl?: string }
  }
}

function clean(url: string | undefined): string {
  return (url ?? '').trim().replace(/\/+$/, '')
}

/**
 * URL base da API. Prioridade: config.js (runtime, imagem Docker) > VITE_API_URL (build) >
 * '/api' no desenvolvimento (proxy do Vite). Nunca há localhost fixo: em produção sem
 * configuração o valor fica vazio e a aplicação avisa que a API não foi configurada.
 */
export function resolveApiUrl(): string {
  const runtime = clean(typeof window !== 'undefined' ? window.__APP_CONFIG__?.apiUrl : undefined)
  if (runtime) return runtime
  const build = clean(import.meta.env.VITE_API_URL as string | undefined)
  if (build) return build
  return import.meta.env.DEV ? '/api' : ''
}

export const apiUrl = resolveApiUrl()
export const isApiConfigured = apiUrl !== ''
export const appVersion = (import.meta.env.VITE_APP_VERSION as string | undefined) ?? 'dev'
