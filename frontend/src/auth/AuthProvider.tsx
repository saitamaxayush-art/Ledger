/** Keeps track of who is signed in. The session token is kept in localStorage. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, isApiError, token, type User } from '../api'

type Status = 'loading' | 'signedIn' | 'signedOut'

type Auth = {
  status: Status
  user: User | null
  /** Set when the session ended on its own, so the sign-in page can say why. */
  notice: string | null
  login: (username: string, password: string) => Promise<User>
  register: (body: import('../api').RegisterBody) => Promise<import('../api').RegisterResult>
  logout: (notice?: string) => void
}

const AuthContext = createContext<Auth | null>(null)

/** Fired by the query client when any call comes back UNAUTHORIZED. */
export const UNAUTHORIZED_EVENT = 'ledger:unauthorized'

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<Status>(token.get() ? 'loading' : 'signedOut')
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!token.get()) return
    let live = true
    api
      .me()
      .then((u) => {
        if (!live) return
        setUser(u)
        setStatus('signedIn')
      })
      .catch((e) => {
        if (!live) return
        if (isApiError(e, 'UNAUTHORIZED')) token.clear()
        setNotice(isApiError(e, 'UNAUTHORIZED') ? 'Your session has ended. Sign in again.' : 'Could not check your session. Sign in again.')
        setStatus('signedOut')
      })
    return () => {
      live = false
    }
  }, [])

  const logout = useCallback(
    (why?: string) => {
      token.clear()
      client.clear()
      setUser(null)
      setNotice(why ?? null)
      setStatus('signedOut')
    },
    [client],
  )

  useEffect(() => {
    const onUnauthorized = () => {
      if (token.get()) logout('Your session has ended. Sign in again.')
    }
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized)
  }, [logout])

  const login = useCallback(
    async (username: string, password: string) => {
      const result = await api.login({ username, password })
      token.set(result.token)
      client.clear()
      setUser(result.user)
      setNotice(null)
      setStatus('signedIn')
      return result.user
    },
    [client],
  )

  const register = useCallback(
    async (body: import('../api').RegisterBody) => {
      const result = await api.register(body)
      if (result.token) {
        token.set(result.token)
        client.clear()
        setUser(result.user)
        setNotice(null)
        setStatus('signedIn')
      }
      return result
    },
    [client],
  )

  const value = useMemo(() => ({ status, user, notice, login, register, logout }), [status, user, notice, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}

/** The signed-in user. Only use inside pages behind RequireAuth. */
export function useUser(): User {
  const { user } = useAuth()
  if (!user) throw new Error('useUser needs a signed-in user')
  return user
}
