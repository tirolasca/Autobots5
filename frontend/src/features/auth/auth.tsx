import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPost } from '@/lib/api'
import { decodeJwt, endSession, lastEndReason, peekSession, startSession, subscribeSession } from '@/lib/session'
import { useToast } from '@/components/ui'
import type { AuthUser, LoginResponse } from '@/types/api'

interface AuthCtx {
  user: AuthUser | null
  login: (nomeUsuario: string, senha: string) => Promise<void>
  logout: () => void
  expiresAt: number | null
}
const AuthContext = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribeSession, peekSession, peekSession)
  const queryClient = useQueryClient()
  const toast = useToast()
  const hadSession = useRef(session !== null)

  // Expiração: encerra a sessão quando o JWT vence (e avisa o usuário).
  useEffect(() => {
    if (!session) return
    const ms = Math.min(session.expiresAt - Date.now(), 2 ** 31 - 1)
    const timer = window.setTimeout(() => endSession('expired'), Math.max(ms, 0))
    return () => window.clearTimeout(timer)
  }, [session])

  useEffect(() => {
    if (session) {
      hadSession.current = true
    } else if (hadSession.current) {
      hadSession.current = false
      queryClient.clear() // nenhum dado do usuário anterior permanece em cache
      if (lastEndReason() === 'expired') toast.warning('Sessão expirada', 'Entre novamente para continuar.')
    }
  }, [session, queryClient, toast])

  const login = useCallback(async (nomeUsuario: string, senha: string) => {
    const data = await apiPost<LoginResponse>('/login', { nomeUsuario, senha })
    const exp = decodeJwt(data.token)?.exp
    const expiresAt = exp ? exp * 1000 : Date.now() + data.expiraEmSegundos * 1000
    // grava a sessão antes de chamar /sistema/eu para que o token já vá no cabeçalho
    const provisional: AuthUser = data.usuario ?? { id: 0, nome: nomeUsuario, nomeUsuario, perfis: [] }
    startSession({ token: data.token, expiresAt, user: provisional })
    if (!data.usuario) {
      try {
        const eu = await apiGet<AuthUser>('/sistema/eu')
        startSession({ token: data.token, expiresAt, user: eu })
      } catch (error) {
        endSession('logout')
        throw error
      }
    }
  }, [])

  const logout = useCallback(() => endSession('logout'), [])
  const value = useMemo<AuthCtx>(
    () => ({ user: session?.user ?? null, login, logout, expiresAt: session?.expiresAt ?? null }),
    [session, login, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
